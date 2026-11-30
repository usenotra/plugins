<?php

if (!defined('ABSPATH')) {
    exit;
}

final class Notra_Attribution
{
    const DAYS = 30;
    const ORDER_LIMIT = 2000;
    const CACHE_KEY = 'notra_wc_attribution';
    const CACHE_TTL = 3600;

    public static function classify(WC_Order $order)
    {
        $referrer = (string) $order->get_meta('_wc_order_attribution_referrer');
        $source = Notra_Agents::source_from_referrer($referrer);
        if ($source !== null) {
            return array('source' => $source, 'matched_by' => 'referrer');
        }
        $source = Notra_Agents::source_from_utm((string) $order->get_meta('_wc_order_attribution_utm_source'));
        if ($source !== null) {
            return array('source' => $source, 'matched_by' => 'utm_source');
        }
        $entry = (string) $order->get_meta('_wc_order_attribution_session_entry');
        $query = (string) wp_parse_url($entry, PHP_URL_QUERY);
        parse_str($query, $params);
        $source = Notra_Agents::source_from_utm(isset($params['utm_source']) ? (string) $params['utm_source'] : '');
        return $source !== null ? array('source' => $source, 'matched_by' => 'landing_page') : null;
    }

    public static function summary($refresh = false)
    {
        $cached = get_transient(self::CACHE_KEY);
        if (!$refresh && is_array($cached)) {
            return $cached;
        }

        $orders = wc_get_orders(array(
            'limit' => self::ORDER_LIMIT,
            'status' => array('wc-processing', 'wc-completed', 'wc-on-hold'),
            'date_created' => '>' . (time() - self::DAYS * DAY_IN_SECONDS),
            'orderby' => 'date',
            'order' => 'DESC',
        ));

        $sources = array();
        $recent = array();
        $matched = 0;
        foreach ($orders as $order) {
            $match = self::classify($order);
            if ($match === null) {
                continue;
            }
            $matched++;
            $currency = $order->get_currency();
            $key = $match['source'] . ':' . $currency;
            if (!isset($sources[$key])) {
                $sources[$key] = array('source' => $match['source'], 'orders' => 0, 'revenue' => 0.0, 'currency' => $currency);
            }
            $sources[$key]['orders']++;
            $sources[$key]['revenue'] += (float) $order->get_total();
            if (count($recent) < 10) {
                $recent[] = array(
                    'id' => $order->get_id(),
                    'number' => $order->get_order_number(),
                    'source' => $match['source'],
                    'total' => (float) $order->get_total(),
                    'currency' => $currency,
                    'date' => $order->get_date_created() ? $order->get_date_created()->date_i18n(get_option('date_format')) : '',
                    'edit_url' => $order->get_edit_order_url(),
                );
            }
        }

        $sources = array_values($sources);
        usort($sources, function ($a, $b) {
            return $b['revenue'] <=> $a['revenue'];
        });

        $summary = array('checked' => count($orders), 'orders' => $matched, 'sources' => $sources, 'recent' => $recent);
        set_transient(self::CACHE_KEY, $summary, self::CACHE_TTL);
        return $summary;
    }
}

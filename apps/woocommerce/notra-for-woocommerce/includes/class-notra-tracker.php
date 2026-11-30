<?php

if (!defined('ABSPATH')) {
    exit;
}

final class Notra_Tracker
{
    const INGEST_URL = 'https://ingest.usenotra.com/api/geo/ingest';
    const ASSET_PATTERN = '/\.(css|js|mjs|map|png|jpe?g|gif|webp|avif|svg|ico|woff2?|ttf|otf|eot|mp4|webm|mp3|pdf|zip)$/i';
    const STORE_API_PREFIX = '/wp-json/wc/store/';
    const STORE_API_ROUTE = '/wc/store/';
    const JOURNEY_PARAM = 'ntr';
    const JOURNEY_PATTERN = '/^[A-Za-z0-9_-]{8,32}$/';
    const TRACING_HEADERS = array('HTTP_TRACEPARENT', 'HTTP_B3', 'HTTP_X_B3_TRACEID');
    const PREFETCH_HEADERS = array('HTTP_SEC_PURPOSE', 'HTTP_PURPOSE', 'HTTP_X_MOZ');

    public static function register()
    {
        add_action('wp_head', array(__CLASS__, 'print_script'), 1);
        add_action('shutdown', array(__CLASS__, 'capture'), PHP_INT_MAX);
    }

    private static function ingest_url()
    {
        return defined('NOTRA_INGEST_URL') ? NOTRA_INGEST_URL : self::INGEST_URL;
    }

    public static function collect_url()
    {
        return (string) preg_replace('#/api/geo/ingest$#', '/api/collect', self::ingest_url());
    }

    public static function print_script()
    {
        $web_key = (string) Notra_Options::get('web_key');
        $script_url = (string) Notra_Options::get('script_url');
        if ($web_key === '' || $script_url === '') {
            return;
        }
        printf(
            '<script defer src="%s" data-key="%s" data-api="%s"></script>' . "\n",
            esc_url($script_url),
            esc_attr($web_key),
            esc_url((string) Notra_Options::get('collect_url'))
        );
    }

    private static function should_capture()
    {
        if (!Notra_Options::is_tracking()) {
            return false;
        }
        if (is_admin() || wp_doing_ajax() || wp_doing_cron() || (defined('WP_CLI') && WP_CLI)) {
            return false;
        }
        $method = isset($_SERVER['REQUEST_METHOD']) ? strtoupper(sanitize_text_field(wp_unslash($_SERVER['REQUEST_METHOD']))) : 'GET';
        if ($method !== 'GET' && $method !== 'HEAD') {
            return false;
        }
        $path = self::site_path();
        if (preg_match('/\/llms(-full)?\.txt$/', $path) || preg_match('#^/wp-sitemap[\w-]*\.xml$#', $path)) {
            return true;
        }
        // AI shopping agents read products and prices through the Store API.
        $rest_route = isset($_GET['rest_route']) ? sanitize_text_field(wp_unslash($_GET['rest_route'])) : '';
        if (strpos($path, self::STORE_API_PREFIX) === 0 || strpos($rest_route, self::STORE_API_ROUTE) === 0) {
            return Notra_Agents::looks_like_agent(self::server('HTTP_USER_AGENT'));
        }
        if ((defined('REST_REQUEST') && REST_REQUEST) || strpos($path, '/wp-') === 0) {
            return false;
        }
        return !preg_match(self::ASSET_PATTERN, $path);
    }

    /**
     * The request path relative to the site, so a store installed in a subdirectory matches the same rules.
     */
    private static function site_path()
    {
        $path = (string) wp_parse_url(self::server('REQUEST_URI'), PHP_URL_PATH);
        $base = rtrim((string) wp_parse_url(home_url('/'), PHP_URL_PATH), '/');
        return $base !== '' && strpos($path, $base . '/') === 0 ? substr($path, strlen($base)) : $path;
    }

    /**
     * REQUEST_URI already holds the subdirectory of a store installed in one, so only the origin comes from home_url().
     * esc_url_raw keeps percent-encoded paths that sanitize_text_field would strip.
     */
    private static function request_url()
    {
        $uri = isset($_SERVER['REQUEST_URI']) ? wp_unslash($_SERVER['REQUEST_URI']) : '/';
        return esc_url_raw(preg_replace('#^(https?://[^/]+).*$#i', '$1', home_url()) . $uri);
    }

    private static function is_https()
    {
        return is_ssl() || strtolower(self::server('HTTP_X_FORWARDED_PROTO')) === 'https';
    }

    private static function server($key)
    {
        return isset($_SERVER[$key]) ? sanitize_text_field(wp_unslash($_SERVER[$key])) : '';
    }

    private static function client_ip()
    {
        $forwarded = self::server('HTTP_X_FORWARDED_FOR');
        if ($forwarded !== '') {
            return trim(explode(',', $forwarded)[0]);
        }
        return self::server('HTTP_X_REAL_IP') !== '' ? self::server('HTTP_X_REAL_IP') : self::server('REMOTE_ADDR');
    }

    /**
     * The request headers Notra uses to spot agents that send a browser user agent. Browsers only send client hints and
     * fetch metadata over HTTPS, so on plain HTTP every visitor would look like an agent and nothing is sent.
     */
    private static function signals()
    {
        if (!self::is_https()) {
            return null;
        }
        $prefetch = isset($_SERVER['HTTP_NEXT_ROUTER_PREFETCH']);
        foreach (self::PREFETCH_HEADERS as $key) {
            $prefetch = $prefetch || stripos(self::server($key), 'prefetch') !== false;
        }
        $tracing = false;
        foreach (self::TRACING_HEADERS as $key) {
            $tracing = $tracing || isset($_SERVER[$key]);
        }
        return array(
            'clientHints' => isset($_SERVER['HTTP_SEC_CH_UA']),
            'fetchMode' => self::server('HTTP_SEC_FETCH_MODE') !== '' ? self::server('HTTP_SEC_FETCH_MODE') : null,
            'tracing' => $tracing,
            'prefetch' => $prefetch,
        );
    }

    public static function journey_id()
    {
        $value = isset($_GET[self::JOURNEY_PARAM]) ? sanitize_text_field(wp_unslash($_GET[self::JOURNEY_PARAM])) : '';
        return preg_match(self::JOURNEY_PATTERN, $value) ? $value : '';
    }

    public static function capture()
    {
        if (!self::should_capture()) {
            return;
        }

        $user_agent = self::server('HTTP_USER_AGENT');
        $referer = isset($_SERVER['HTTP_REFERER']) ? esc_url_raw(wp_unslash($_SERVER['HTTP_REFERER'])) : '';
        $flushed = function_exists('fastcgi_finish_request');
        // Without fastcgi_finish_request the send happens before the response ends, so only send known agents and AI referrals.
        if (!$flushed && !Notra_Agents::looks_like_agent($user_agent) && Notra_Agents::source_from_referrer($referer) === null) {
            return;
        }
        $country = strtoupper(self::server('HTTP_CF_IPCOUNTRY'));

        $payload = array_filter(array(
            'timestamp' => gmdate('c'),
            'method' => self::server('REQUEST_METHOD') !== '' ? self::server('REQUEST_METHOD') : 'GET',
            'url' => self::request_url(),
            'ip' => self::client_ip(),
            'userAgent' => $user_agent,
            'referer' => $referer,
            'accept' => self::server('HTTP_ACCEPT'),
            'acceptLanguage' => self::server('HTTP_ACCEPT_LANGUAGE'),
            'status' => http_response_code() ?: 200,
            'signals' => self::signals(),
            'geo' => preg_match('/^[A-Z]{2}$/', $country) && $country !== 'XX' ? array('country' => $country) : null,
        ), function ($value) {
            return $value !== '' && $value !== null;
        });

        if ($flushed) {
            fastcgi_finish_request();
        }

        wp_remote_post(self::ingest_url(), array(
            'headers' => array(
                'Authorization' => 'Bearer ' . Notra_Options::secret('tracking_token'),
                'Content-Type' => 'application/json',
            ),
            'body' => wp_json_encode($payload),
            'timeout' => $flushed ? 2 : 0.5,
            'blocking' => $flushed,
        ));
    }
}

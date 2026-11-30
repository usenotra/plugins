<?php

if (!defined('ABSPATH')) {
    exit;
}

final class Notra_Tracker
{
    const INGEST_URL = 'https://ingest.usenotra.com/api/geo/ingest';
    const ASSET_PATTERN = '/\.(css|js|mjs|map|png|jpe?g|gif|webp|avif|svg|ico|woff2?|ttf|otf|eot|mp4|webm|mp3|pdf|zip|xml)$/i';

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
        if (is_admin() || wp_doing_ajax() || wp_doing_cron() || (defined('REST_REQUEST') && REST_REQUEST) || (defined('WP_CLI') && WP_CLI)) {
            return false;
        }
        $method = isset($_SERVER['REQUEST_METHOD']) ? strtoupper(sanitize_text_field(wp_unslash($_SERVER['REQUEST_METHOD']))) : 'GET';
        if ($method !== 'GET' && $method !== 'HEAD') {
            return false;
        }
        $path = (string) wp_parse_url(self::server('REQUEST_URI'), PHP_URL_PATH);
        if (preg_match('/\/llms(-full)?\.txt$/', $path)) {
            return true;
        }
        return !preg_match(self::ASSET_PATTERN, $path) && strpos($path, '/wp-') !== 0;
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

    public static function capture()
    {
        if (!self::should_capture()) {
            return;
        }

        $user_agent = self::server('HTTP_USER_AGENT');
        $referer = isset($_SERVER['HTTP_REFERER']) ? esc_url_raw(wp_unslash($_SERVER['HTTP_REFERER'])) : '';
        $flushed = function_exists('fastcgi_finish_request');
        if (!$flushed && !Notra_Agents::looks_like_agent($user_agent) && Notra_Agents::source_from_referrer($referer) === null) {
            return;
        }

        $payload = array_filter(array(
            'timestamp' => gmdate('c'),
            'method' => self::server('REQUEST_METHOD') !== '' ? self::server('REQUEST_METHOD') : 'GET',
            'url' => home_url(self::server('REQUEST_URI')),
            'ip' => self::client_ip(),
            'userAgent' => $user_agent,
            'referer' => $referer,
            'accept' => self::server('HTTP_ACCEPT'),
            'acceptLanguage' => self::server('HTTP_ACCEPT_LANGUAGE'),
            'status' => http_response_code() ?: 200,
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

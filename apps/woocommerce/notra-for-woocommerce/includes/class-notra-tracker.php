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

    private static function request()
    {
        $uri = isset($_SERVER['REQUEST_URI']) ? wp_unslash($_SERVER['REQUEST_URI']) : '/';
        $home = home_url();
        $path = (string) wp_parse_url($uri, PHP_URL_PATH);
        $base = rtrim((string) wp_parse_url($home, PHP_URL_PATH), '/');
        if ($base !== '' && strpos($path, $base . '/') === 0) {
            $path = substr($path, strlen($base));
        }
        $method = self::server('REQUEST_METHOD');

        return array(
            'method' => $method !== '' ? $method : 'GET',
            'uri' => $uri,
            'path' => $path,
            'home' => $home,
            'user_agent' => self::server('HTTP_USER_AGENT'),
            'referer' => isset($_SERVER['HTTP_REFERER']) ? esc_url_raw(wp_unslash($_SERVER['HTTP_REFERER'])) : '',
            'accept' => self::server('HTTP_ACCEPT'),
            'accept_language' => self::server('HTTP_ACCEPT_LANGUAGE'),
            'rest_route' => isset($_GET['rest_route']) && is_string($_GET['rest_route']) ? sanitize_text_field(wp_unslash($_GET['rest_route'])) : '',
            'rest' => defined('REST_REQUEST') && REST_REQUEST,
            'background' => is_admin() || wp_doing_ajax() || wp_doing_cron() || (defined('WP_CLI') && WP_CLI),
        );
    }

    private static function request_kind(array $request)
    {
        $method = strtoupper($request['method']);
        if ($request['background'] || ($method !== 'GET' && $method !== 'HEAD')) {
            return 'excluded';
        }
        $path = $request['path'];
        if (preg_match('#/llms(-full)?\.txt$#', $path) || preg_match('#^/wp-sitemap[\w-]*\.xml$#', $path)) {
            return 'discovery';
        }
        if (strpos($path, self::STORE_API_PREFIX) === 0 || strpos($request['rest_route'], self::STORE_API_ROUTE) === 0) {
            return 'store_api';
        }
        if ($request['rest'] || $request['rest_route'] !== '' || strpos($path, '/wp-') === 0 || preg_match(self::ASSET_PATTERN, $path)) {
            return 'excluded';
        }
        return 'page';
    }

    private static function should_capture(array $request, $can_flush)
    {
        if (!Notra_Options::is_tracking()) {
            return false;
        }
        $kind = self::request_kind($request);
        if ($kind === 'excluded' || ($kind === 'store_api' && !Notra_Agents::looks_like_agent($request['user_agent']))) {
            return false;
        }
        return $can_flush
            || Notra_Agents::looks_like_agent($request['user_agent'])
            || Notra_Agents::source_from_referrer($request['referer']) !== null;
    }

    private static function request_url(array $request)
    {
        return esc_url_raw(preg_replace('#^(https?://[^/]+).*$#i', '$1', $request['home']) . $request['uri']);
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
        $fetch_mode = self::server('HTTP_SEC_FETCH_MODE');
        return array(
            'clientHints' => isset($_SERVER['HTTP_SEC_CH_UA']),
            'fetchMode' => $fetch_mode !== '' ? $fetch_mode : null,
            'tracing' => $tracing,
            'prefetch' => $prefetch,
        );
    }

    public static function capture()
    {
        if (self::server('HTTP_X_NOTRA_CRAWL_CHECK') === '1') {
            return;
        }
        $request = self::request();
        $can_flush = function_exists('fastcgi_finish_request');
        if (!self::should_capture($request, $can_flush)) {
            return;
        }

        $country = strtoupper(self::server('HTTP_CF_IPCOUNTRY'));

        $payload = array_filter(array(
            'timestamp' => gmdate('c'),
            'method' => $request['method'],
            'url' => Notra_Journey::event_url(self::request_url($request)),
            'ip' => self::client_ip(),
            'userAgent' => $request['user_agent'],
            'referer' => $request['referer'],
            'accept' => $request['accept'],
            'acceptLanguage' => $request['accept_language'],
            'status' => http_response_code() ?: 200,
            'signals' => self::signals(),
            'geo' => preg_match('/^[A-Z]{2}$/', $country) && $country !== 'XX' ? array('country' => $country) : null,
        ), function ($value) {
            return $value !== '' && $value !== null;
        });

        if ($can_flush) {
            fastcgi_finish_request();
        }

        wp_remote_post(self::ingest_url(), array(
            'headers' => array(
                'Authorization' => 'Bearer ' . Notra_Options::secret('tracking_token'),
                'Content-Type' => 'application/json',
            ),
            'body' => wp_json_encode($payload),
            'timeout' => $can_flush ? 2 : 0.5,
            'blocking' => $can_flush,
        ));
    }
}

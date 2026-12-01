<?php

if (!defined('ABSPATH')) {
    exit;
}

final class Notra_Api
{
    const BASE_URL = 'https://api.usenotra.com/v1';
    const DASHBOARD_URL = 'https://app.usenotra.com';
    const TIMEOUT = 15;

    private $api_key;
    private $organization_id;

    public function __construct($api_key, $organization_id = '')
    {
        $this->api_key = $api_key;
        $this->organization_id = $organization_id;
    }

    public static function from_settings()
    {
        $key = Notra_Options::secret('api_key');
        return $key === '' ? null : new self($key, (string) Notra_Options::get('organization_id'));
    }

    private function base_url()
    {
        return defined('NOTRA_API_URL') ? NOTRA_API_URL : self::BASE_URL;
    }

    private function headers()
    {
        $headers = array(
            'Authorization' => 'Bearer ' . $this->api_key,
            'Accept' => 'application/json',
            'User-Agent' => 'notra-woocommerce/' . NOTRA_WC_VERSION,
        );
        if ($this->organization_id !== '') {
            $headers['X-Notra-Organization-Id'] = $this->organization_id;
        }
        return $headers;
    }

    private static function parse($status, $body)
    {
        $json = json_decode((string) $body, true);
        if ($status >= 200 && $status < 300 && is_array($json)) {
            return $json;
        }
        return new WP_Error('notra_api', self::describe_error($status, $json), array('status' => $status));
    }

    private static function unreachable()
    {
        return new WP_Error('notra_unreachable', __("Couldn't reach Notra. Try again in a minute.", 'notra-for-woocommerce'));
    }

    /**
     * Parallel requests go through Requests directly, which skips the WordPress HTTP settings. Stores that send
     * outgoing requests through a proxy (WP_PROXY_HOST) use the WordPress path one request at a time instead.
     */
    public static function can_send_in_parallel()
    {
        return class_exists('\WpOrg\Requests\Requests') && !(new WP_HTTP_Proxy())->is_enabled();
    }

    /**
     * Sends independent GET requests at the same time, like the crawl check does, so a screen that needs several
     * reports waits for the slowest one instead of all of them in a row. Results keep the keys of $paths.
     */
    public function get_many(array $paths)
    {
        if (!self::can_send_in_parallel()) {
            $results = array();
            foreach ($paths as $key => $path) {
                $results[$key] = $this->request('GET', $path);
            }
            return $results;
        }
        $requests = array();
        foreach ($paths as $key => $path) {
            $requests[$key] = array(
                'url' => $this->base_url() . $path,
                'headers' => $this->headers(),
                'type' => 'GET',
                'options' => array('timeout' => self::TIMEOUT, 'verify' => true),
            );
        }
        $responses = \WpOrg\Requests\Requests::request_multiple($requests);
        $results = array();
        foreach ($paths as $key => $path) {
            $response = isset($responses[$key]) ? $responses[$key] : null;
            $results[$key] = $response instanceof \WpOrg\Requests\Response
                ? self::parse((int) $response->status_code, $response->body)
                : self::unreachable();
        }
        return $results;
    }

    /**
     * GET requests for a GEO endpoint of the project, sent together. See get_many().
     */
    public function geo_many($project_id, array $paths)
    {
        return $this->get_many(array_map(function ($path) use ($project_id) {
            return self::project_path($project_id) . '/geo' . $path;
        }, $paths));
    }

    private function request($method, $path, $body = null)
    {
        $args = array('method' => $method, 'headers' => $this->headers(), 'timeout' => self::TIMEOUT);
        if ($body !== null) {
            $args['headers']['Content-Type'] = 'application/json';
            $args['body'] = wp_json_encode($body);
        }

        $response = wp_remote_request($this->base_url() . $path, $args);
        if (is_wp_error($response)) {
            return self::unreachable();
        }
        return self::parse((int) wp_remote_retrieve_response_code($response), wp_remote_retrieve_body($response));
    }

    private static function describe_error($status, $json)
    {
        if ($status === 401) {
            return __('Notra rejected this API key. Check that it is correct and has not been revoked.', 'notra-for-woocommerce');
        }
        if ($status === 403) {
            return __('This API key is missing a permission. Create a key with read and write access.', 'notra-for-woocommerce');
        }
        if (is_array($json) && isset($json['error']['message'])) {
            return (string) $json['error']['message'];
        }
        if (is_array($json) && isset($json['error']) && is_string($json['error'])) {
            return $json['error'];
        }
        if ($status === 402) {
            return __('This Notra workspace needs a plan with GEO to use this feature.', 'notra-for-woocommerce');
        }
        return sprintf(__('Notra returned HTTP %d.', 'notra-for-woocommerce'), $status);
    }

    private static function project_path($project_id)
    {
        return '/projects/' . rawurlencode($project_id);
    }

    public static function dashboard_url($path = '')
    {
        return (defined('NOTRA_DASHBOARD_URL') ? NOTRA_DASHBOARD_URL : self::DASHBOARD_URL) . $path;
    }

    /**
     * Calls a GEO endpoint of the project, such as `/prompts`.
     */
    public function geo($method, $project_id, $path, $body = null)
    {
        return $this->request($method, self::project_path($project_id) . '/geo' . $path, $body);
    }

    public function list_projects()
    {
        return $this->request('GET', '/projects');
    }

    public function create_project($name)
    {
        return $this->request('POST', '/projects', array('name' => $name));
    }

    public function issue_ingest_token($project_id)
    {
        return $this->request('POST', '/geo/ingest/token?projectId=' . rawurlencode($project_id));
    }

    public function add_tracked_domains($project_id, array $hosts)
    {
        $result = $this->request('GET', self::project_path($project_id) . '/geo/settings');
        if (is_wp_error($result)) {
            return $result;
        }
        $settings = isset($result['settings']) ? $result['settings'] : null;
        if (!is_array($settings)) {
            return 'missing-settings';
        }
        $existing = array_map('strtolower', $settings['domains']);
        $missing = array_values(array_diff(array_map('strtolower', $hosts), $existing));
        if (count($missing) === 0) {
            return 'already-tracked';
        }
        $body = array();
        foreach (array('companyName', 'aliases', 'conversionPaths', 'languages', 'engines', 'enforceZdr', 'nonZdrApprovedEngines', 'trackWithoutSearch', 'enabled', 'scanIntervalHours') as $field) {
            if (array_key_exists($field, $settings)) {
                $body[$field] = $settings[$field];
            }
        }
        $body['domains'] = array_merge($settings['domains'], $missing);
        $updated = $this->request('PATCH', self::project_path($project_id) . '/geo/settings', $body);
        return is_wp_error($updated) ? $updated : 'added';
    }
}

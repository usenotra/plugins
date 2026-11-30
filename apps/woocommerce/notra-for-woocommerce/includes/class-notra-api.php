<?php

if (!defined('ABSPATH')) {
    exit;
}

final class Notra_Api
{
    const BASE_URL = 'https://api.usenotra.com/v1';
    const DASHBOARD_URL = 'https://app.usenotra.com';
    const REPORT_DAYS = 30;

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

    private function request($method, $path, $body = null)
    {
        $headers = array(
            'Authorization' => 'Bearer ' . $this->api_key,
            'Accept' => 'application/json',
            'User-Agent' => 'notra-woocommerce/' . NOTRA_WC_VERSION,
        );
        if ($this->organization_id !== '') {
            $headers['X-Notra-Organization-Id'] = $this->organization_id;
        }
        $args = array('method' => $method, 'headers' => $headers, 'timeout' => 15);
        if ($body !== null) {
            $args['headers']['Content-Type'] = 'application/json';
            $args['body'] = wp_json_encode($body);
        }

        $response = wp_remote_request($this->base_url() . $path, $args);
        if (is_wp_error($response)) {
            return new WP_Error('notra_unreachable', __("Couldn't reach Notra. Try again in a minute.", 'notra-for-woocommerce'));
        }

        $status = (int) wp_remote_retrieve_response_code($response);
        $json = json_decode(wp_remote_retrieve_body($response), true);
        if ($status >= 200 && $status < 300 && is_array($json)) {
            return $json;
        }
        return new WP_Error('notra_api', self::describe_error($status, $json), array('status' => $status));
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

    public function traffic_overview($project_id, $host)
    {
        $query = http_build_query(array('days' => self::REPORT_DAYS, 'host' => $host));
        return $this->request('GET', self::project_path($project_id) . '/geo/traffic/overview?' . $query);
    }

    public function visibility_overview($project_id)
    {
        return $this->request('GET', self::project_path($project_id) . '/geo/visibility/overview?days=' . self::REPORT_DAYS);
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

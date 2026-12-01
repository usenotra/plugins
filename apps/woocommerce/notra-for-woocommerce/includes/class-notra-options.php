<?php

if (!defined('ABSPATH')) {
    exit;
}

final class Notra_Options
{
    const OPTION = 'notra_wc_settings';
    const REPORT_PREFIX = 'notra_wc_report_';
    const CIPHER = 'aes-256-gcm';

    public static function all()
    {
        $defaults = array(
            'api_key' => '',
            'organization_id' => '',
            'organization_name' => '',
            'project_id' => '',
            'project_name' => '',
            'tracking_token' => '',
            'web_key' => '',
            'script_url' => '',
            'collect_url' => '',
            'llms_enabled' => true,
        );
        $stored = get_option(self::OPTION, array());
        return array_merge($defaults, is_array($stored) ? $stored : array());
    }

    public static function get($key)
    {
        $all = self::all();
        return isset($all[$key]) ? $all[$key] : null;
    }

    public static function update(array $values)
    {
        update_option(self::OPTION, array_merge(self::all(), $values), false);
    }

    public static function secret($key)
    {
        $value = self::get($key);
        return is_string($value) && $value !== '' ? self::decrypt($value) : '';
    }

    public static function set_secret($key, $plaintext)
    {
        self::update(array($key => $plaintext === '' ? '' : self::encrypt($plaintext)));
    }

    public static function is_connected()
    {
        return self::get('api_key') !== '';
    }

    public static function is_tracking()
    {
        return self::get('tracking_token') !== '' && self::get('project_id') !== '';
    }

    public static function disconnect()
    {
        self::update(array(
            'api_key' => '',
            'organization_id' => '',
            'organization_name' => '',
            'project_id' => '',
            'project_name' => '',
            'tracking_token' => '',
            'web_key' => '',
            'script_url' => '',
            'collect_url' => '',
        ));
    }

    public static function save_report($kind, array $report)
    {
        update_option(self::REPORT_PREFIX . $kind, array('created_at' => gmdate('c'), 'report' => $report), false);
    }

    public static function report($kind)
    {
        $stored = get_option(self::REPORT_PREFIX . $kind, null);
        return is_array($stored) && isset($stored['report']) ? $stored : null;
    }

    private static function key()
    {
        return hash('sha256', wp_salt('auth') . 'notra-for-woocommerce', true);
    }

    private static function encrypt($plaintext)
    {
        $iv = random_bytes(12);
        $tag = '';
        $ciphertext = openssl_encrypt($plaintext, self::CIPHER, self::key(), OPENSSL_RAW_DATA, $iv, $tag);
        if ($ciphertext === false) {
            return '';
        }
        return 'v1.' . base64_encode($iv) . '.' . base64_encode($tag) . '.' . base64_encode($ciphertext);
    }

    private static function decrypt($payload)
    {
        $parts = explode('.', $payload);
        if (count($parts) !== 4 || $parts[0] !== 'v1') {
            return '';
        }
        $plaintext = openssl_decrypt(
            base64_decode($parts[3]),
            self::CIPHER,
            self::key(),
            OPENSSL_RAW_DATA,
            base64_decode($parts[1]),
            base64_decode($parts[2])
        );
        return $plaintext === false ? '' : $plaintext;
    }
}

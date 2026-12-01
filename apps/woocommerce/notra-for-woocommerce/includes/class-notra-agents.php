<?php

if (!defined('ABSPATH')) {
    exit;
}

final class Notra_Agents
{
    private static $data = null;

    private static function data()
    {
        if (self::$data === null) {
            $path = NOTRA_WC_DIR . 'data/ai-agents.json';
            $decoded = is_readable($path) ? json_decode((string) file_get_contents($path), true) : null;
            self::$data = is_array($decoded) ? $decoded : array('agents' => array(), 'referrers' => array());
        }
        return self::$data;
    }

    public static function agents()
    {
        return self::data()['agents'];
    }

    public static function referrers()
    {
        return self::data()['referrers'];
    }

    private static function host_matches($host, array $candidates)
    {
        $host = preg_replace('/^www\./', '', strtolower($host));
        foreach ($candidates as $candidate) {
            if ($host === $candidate || substr($host, -strlen('.' . $candidate)) === '.' . $candidate) {
                return true;
            }
        }
        return false;
    }

    public static function source_from_referrer($referrer)
    {
        $host = is_string($referrer) && $referrer !== '' ? wp_parse_url($referrer, PHP_URL_HOST) : null;
        if (!is_string($host) || $host === '') {
            return null;
        }
        foreach (self::referrers() as $entry) {
            if (self::host_matches($host, $entry['hosts'])) {
                return $entry['source'];
            }
        }
        return null;
    }

    public static function source_from_utm($utm_source)
    {
        $utm_source = is_string($utm_source) ? strtolower(trim($utm_source)) : '';
        if ($utm_source === '') {
            return null;
        }
        foreach (self::referrers() as $entry) {
            if (in_array($utm_source, $entry['utmSources'], true)) {
                return $entry['source'];
            }
        }
        return null;
    }

    public static function is_known_ai_agent($user_agent)
    {
        foreach (self::agents() as $agent) {
            if (preg_match('~(?:^|[\s(;])' . preg_quote($agent['token'], '~') . '(?=$|[/\s;)])~i', $user_agent)) {
                return true;
            }
        }
        return false;
    }

    public static function looks_like_agent($user_agent)
    {
        $user_agent = strtolower((string) $user_agent);
        if ($user_agent === '') {
            return true;
        }
        foreach (self::agents() as $agent) {
            if (strpos($user_agent, strtolower($agent['token'])) !== false) {
                return true;
            }
        }
        return (bool) preg_match('/bot|crawl|spider|agent|fetch|python|curl|wget|headless|http-client|axios|node|go-http|java\//', $user_agent);
    }
}

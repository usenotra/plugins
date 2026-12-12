<?php

if (!defined('ABSPATH')) {
    exit;
}

final class Notra_Robots
{
    public static function parse($text)
    {
        $groups = array();
        $sitemaps = array();
        $current = null;
        $collecting_agents = false;

        foreach (preg_split('/\r?\n/', (string) $text) as $raw_line) {
            $line = trim(preg_replace('/#.*$/', '', $raw_line));
            $separator = strpos($line, ':');
            if ($separator === false) {
                continue;
            }
            $field = strtolower(trim(substr($line, 0, $separator)));
            $value = trim(substr($line, $separator + 1));

            if ($field === 'sitemap') {
                if ($value !== '') {
                    $sitemaps[] = $value;
                }
                continue;
            }

            if ($field === 'user-agent') {
                if ($current === null || !$collecting_agents) {
                    $groups[] = array('agents' => array(), 'rules' => array());
                    $current = count($groups) - 1;
                }
                $groups[$current]['agents'][] = strtolower($value);
                $collecting_agents = true;
                continue;
            }

            if (($field === 'allow' || $field === 'disallow') && $current !== null) {
                $collecting_agents = false;
                if ($field === 'disallow' && $value === '') {
                    continue;
                }
                $groups[$current]['rules'][] = array('allow' => $field === 'allow', 'path' => $value);
            }
        }

        return array('groups' => $groups, 'sitemaps' => $sitemaps);
    }

    private static function rule_matches(array $rule, $path)
    {
        $anchored = substr($rule['path'], -1) === '$';
        if (!$anchored && strpos($rule['path'], '*') === false) {
            return strncmp($path, $rule['path'], strlen($rule['path'])) === 0;
        }
        $pattern = $anchored ? substr($rule['path'], 0, -1) : $rule['path'];
        $regex = implode('.*', array_map(function ($part) {
            return preg_quote($part, '/');
        }, explode('*', $pattern)));
        return (bool) preg_match('/^' . $regex . ($anchored ? '$' : '') . '/', $path);
    }

    public static function evaluate(array $robots, $token, $path)
    {
        $normalized = strtolower($token);
        $rules = array();
        $matched_agent = null;

        foreach ($robots['groups'] as $group) {
            if (in_array($normalized, $group['agents'], true)) {
                $rules = array_merge($rules, $group['rules']);
                $matched_agent = $token;
            }
        }
        if ($matched_agent === null) {
            foreach ($robots['groups'] as $group) {
                if (in_array('*', $group['agents'], true)) {
                    $rules = array_merge($rules, $group['rules']);
                    $matched_agent = '*';
                }
            }
        }
        if ($matched_agent === null) {
            return array('allowed' => true, 'agent' => null, 'rule' => null);
        }

        $best = null;
        foreach ($rules as $rule) {
            if (!self::rule_matches($rule, $path)) {
                continue;
            }
            $longer = $best === null || strlen($rule['path']) > strlen($best['path']);
            $tie_allows = $best !== null && strlen($rule['path']) === strlen($best['path']) && $rule['allow'];
            if ($longer || $tie_allows) {
                $best = $rule;
            }
        }

        return array('allowed' => $best === null ? true : $best['allow'], 'agent' => $matched_agent, 'rule' => $best);
    }
}

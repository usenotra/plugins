<?php

if (!defined('ABSPATH')) {
    exit;
}

final class Notra_Plugin
{
    public static function boot()
    {
        Notra_Llms::register();
        Notra_Tracker::register();
        if (is_admin()) {
            Notra_Admin::register();
            Notra_Visibility_Admin::register();
        }
    }

    public static function activate()
    {
        Notra_Llms::add_rewrite_rules();
        flush_rewrite_rules();
    }

    public static function deactivate()
    {
        flush_rewrite_rules();
    }
}

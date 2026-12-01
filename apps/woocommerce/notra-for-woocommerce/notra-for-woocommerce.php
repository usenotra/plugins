<?php
/**
 * Plugin Name: Notra for WooCommerce
 * Plugin URI: https://www.usenotra.com
 * Description: See whether ChatGPT, Claude, Gemini and Perplexity can read your store, track AI crawlers and AI referrals, publish llms.txt and measure revenue from AI assistants.
 * Version: 0.1.0
 * Author: Notra
 * Author URI: https://www.usenotra.com
 * License: GPL-2.0-or-later
 * Requires at least: 6.2
 * Requires PHP: 7.4
 * Requires Plugins: woocommerce
 * WC requires at least: 8.5
 * WC tested up to: 10.3
 * Text Domain: notra-for-woocommerce
 */

if (!defined('ABSPATH')) {
    exit;
}

define('NOTRA_WC_VERSION', '0.1.0');
define('NOTRA_WC_FILE', __FILE__);
define('NOTRA_WC_DIR', plugin_dir_path(__FILE__));
define('NOTRA_WC_URL', plugin_dir_url(__FILE__));

require_once NOTRA_WC_DIR . 'includes/class-notra-options.php';
require_once NOTRA_WC_DIR . 'includes/class-notra-agents.php';
require_once NOTRA_WC_DIR . 'includes/class-notra-robots.php';
require_once NOTRA_WC_DIR . 'includes/class-notra-html.php';
require_once NOTRA_WC_DIR . 'includes/class-notra-policy.php';
require_once NOTRA_WC_DIR . 'includes/class-notra-api.php';
require_once NOTRA_WC_DIR . 'includes/class-notra-journey.php';
require_once NOTRA_WC_DIR . 'includes/class-notra-tracker.php';
require_once NOTRA_WC_DIR . 'includes/class-notra-llms.php';
require_once NOTRA_WC_DIR . 'includes/class-notra-crawl.php';
require_once NOTRA_WC_DIR . 'includes/class-notra-readiness.php';
require_once NOTRA_WC_DIR . 'includes/class-notra-attribution.php';
require_once NOTRA_WC_DIR . 'includes/class-notra-visibility.php';
require_once NOTRA_WC_DIR . 'includes/class-notra-visibility-admin.php';
require_once NOTRA_WC_DIR . 'includes/class-notra-admin.php';
require_once NOTRA_WC_DIR . 'includes/class-notra-plugin.php';

register_activation_hook(__FILE__, array('Notra_Plugin', 'activate'));
register_deactivation_hook(__FILE__, array('Notra_Plugin', 'deactivate'));

add_action('before_woocommerce_init', function () {
    if (class_exists('\Automattic\WooCommerce\Utilities\FeaturesUtil')) {
        \Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility('custom_order_tables', __FILE__, true);
    }
});

add_action('plugins_loaded', array('Notra_Plugin', 'boot'));

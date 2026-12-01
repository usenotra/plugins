<?php

if (!defined('ABSPATH')) {
    exit;
}
?>
<div class="notra-header">
    <h1>Notra</h1>
    <?php if ($connected) : ?>
        <span class="notra-connection is-connected">
            <?php
            echo esc_html($project_name !== ''
                ? sprintf(__('Tracking %s', 'notra-for-woocommerce'), $project_name)
                : sprintf(__('Connected to %s. Pick a project in Settings.', 'notra-for-woocommerce'), $organization_name));
            ?>
        </span>
    <?php else : ?>
        <a class="notra-connection" href="<?php echo esc_url(Notra_Admin::url('settings')); ?>"><?php esc_html_e('Not connected to Notra', 'notra-for-woocommerce'); ?></a>
    <?php endif; ?>
</div>

<?php if ($notice) : ?>
    <div class="notice notice-<?php echo esc_attr($notice['type']); ?> is-dismissible"><p><?php echo esc_html($notice['message']); ?></p></div>
<?php endif; ?>

<nav class="nav-tab-wrapper">
    <?php foreach ($tabs as $key => $label) : ?>
        <a class="nav-tab<?php echo $key === $tab ? ' nav-tab-active' : ''; ?>" href="<?php echo esc_url(Notra_Admin::url($key)); ?>"<?php echo $key === $tab ? ' aria-current="page"' : ''; ?>><?php echo esc_html($label); ?></a>
    <?php endforeach; ?>
</nav>

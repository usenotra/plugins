<?php

if (!defined('ABSPATH')) {
    exit;
}
?>
<div class="notra-panel">
    <div class="notra-panel-head"><h2><?php esc_html_e('Notra account', 'notra-for-woocommerce'); ?></h2></div>
    <div class="notra-panel-body">
        <?php if (!$connected) : ?>
            <p><?php echo wp_kses_post(sprintf(__('Paste a Notra API key with read and write access. Create one under API Keys in the <a href="%s" target="_blank" rel="noopener">Notra dashboard</a>.', 'notra-for-woocommerce'), esc_url(Notra_Api::dashboard_url()))); ?></p>
            <form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>">
                <input type="hidden" name="action" value="notra_save_key">
                <?php wp_nonce_field('notra_save_key'); ?>
                <table class="form-table" role="presentation">
                    <tr>
                        <th scope="row"><label for="notra-api-key"><?php esc_html_e('API key', 'notra-for-woocommerce'); ?></label></th>
                        <td><input id="notra-api-key" type="password" name="api_key" class="regular-text" placeholder="ntra_..." autocomplete="off" required></td>
                    </tr>
                    <tr>
                        <th scope="row"><label for="notra-org"><?php esc_html_e('Workspace ID or slug', 'notra-for-woocommerce'); ?></label></th>
                        <td><input id="notra-org" type="text" name="organization_id" class="regular-text"><p class="description"><?php esc_html_e('Only needed when the key belongs to more than one workspace.', 'notra-for-woocommerce'); ?></p></td>
                    </tr>
                </table>
                <?php submit_button(__('Connect', 'notra-for-woocommerce'), 'primary', 'submit', false); ?>
            </form>
        <?php else : ?>
            <?php if ($projects_error !== '') : ?>
                <div class="notice notice-error inline"><p><?php echo esc_html(sprintf(__("Couldn't load your Notra projects: %s", 'notra-for-woocommerce'), $projects_error)); ?></p></div>
            <?php endif; ?>
            <form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>">
                <input type="hidden" name="action" value="notra_select_project">
                <?php wp_nonce_field('notra_select_project'); ?>
                <table class="form-table" role="presentation">
                    <tr>
                        <th scope="row"><?php esc_html_e('Workspace', 'notra-for-woocommerce'); ?></th>
                        <td><?php echo esc_html($organization_name); ?></td>
                    </tr>
                    <tr>
                        <th scope="row"><label for="notra-project"><?php esc_html_e('Project for this store', 'notra-for-woocommerce'); ?></label></th>
                        <td>
                            <select id="notra-project" name="project_id">
                                <?php foreach ($projects as $project) : ?>
                                    <option value="<?php echo esc_attr($project['id']); ?>"<?php selected($selected, $project['id']); ?>><?php echo esc_html($project['name']); ?></option>
                                <?php endforeach; ?>
                                <option value="new"<?php selected($selected, 'new'); ?>><?php esc_html_e('Create a new project for this store', 'notra-for-woocommerce'); ?></option>
                            </select>
                            <?php submit_button($current !== '' ? __('Switch project', 'notra-for-woocommerce') : __('Start tracking', 'notra-for-woocommerce'), 'primary', 'submit', false); ?>
                            <?php if ($tracking) : ?>
                                <p class="description"><?php esc_html_e('AI crawler requests are sent to Notra from your server, and notra.js counts visits from AI assistants. Human page views from the server are dropped by Notra.', 'notra-for-woocommerce'); ?></p>
                            <?php endif; ?>
                        </td>
                    </tr>
                </table>
            </form>
        <?php endif; ?>
    </div>
    <?php if ($connected) : ?>
        <div class="notra-panel-foot">
            <?php Notra_Admin::form('disconnect', __('Disconnect from Notra', 'notra-for-woocommerce'), 'delete', array(), __('Disconnect this store from Notra? Tracking stops until you connect again.', 'notra-for-woocommerce')); ?>
        </div>
    <?php endif; ?>
</div>

<div class="notra-panel">
    <div class="notra-panel-head">
        <h2>llms.txt</h2>
        <span class="notra-badge<?php echo $llms_enabled ? ' notra-good' : ''; ?>"><?php echo esc_html($llms_enabled ? __('Live', 'notra-for-woocommerce') : __('Off', 'notra-for-woocommerce')); ?></span>
    </div>
    <div class="notra-panel-body notra-summary">
        <p class="notra-summary-text">
            <?php
            echo $llms_enabled
                ? wp_kses_post(sprintf(__('Live at <a href="%1$s" target="_blank" rel="noopener">%2$s</a>. It lists your categories, products, posts and pages, and links to a Markdown version of every product.', 'notra-for-woocommerce'), esc_url(Notra_Llms::url()), esc_html(Notra_Llms::url())))
                : esc_html__('Publish an llms.txt that points AI agents to your categories, products, guides and pages.', 'notra-for-woocommerce');
            ?>
        </p>
        <?php Notra_Admin::form('toggle_llms', $llms_enabled ? __('Turn off', 'notra-for-woocommerce') : __('Publish llms.txt', 'notra-for-woocommerce'), $llms_enabled ? 'secondary' : 'primary'); ?>
    </div>
</div>

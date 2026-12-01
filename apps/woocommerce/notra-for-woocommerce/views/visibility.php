<?php

if (!defined('ABSPATH')) {
    exit;
}

if ($error !== '') : ?>
    <div class="notice notice-warning inline"><p><?php echo esc_html($error); ?></p></div>
    <?php return; ?>
<?php elseif ($view === null) : ?>
    <div class="notra-panel">
        <div class="notra-panel-body notra-summary">
            <p class="notra-summary-text"><?php esc_html_e('Connect Notra to choose the questions it asks ChatGPT, Gemini, Claude and other assistants, and to see whether they recommend your store.', 'notra-for-woocommerce'); ?></p>
            <a class="button button-primary" href="<?php echo esc_url(Notra_Admin::url('settings')); ?>"><?php esc_html_e('Connect Notra', 'notra-for-woocommerce'); ?></a>
        </div>
    </div>
    <?php return; ?>
<?php endif; ?>

<?php $scan = $view['scan']; ?>
<div class="notra-panel">
    <div class="notra-panel-body notra-summary">
        <div class="notra-summary-text">
            <?php if (isset($scan['error'])) : ?>
                <p><?php echo esc_html($scan['error']); ?></p>
            <?php else : ?>
                <p>
                    <?php if (isset($scan['badge'])) : ?>
                        <span class="notra-badge notra-<?php echo esc_attr($scan['tone']); ?>"><?php echo esc_html($scan['badge']); ?></span>
                    <?php endif; ?>
                    <?php echo esc_html($scan['text']); ?>
                    <?php if (isset($scan['refresh_url'])) : ?>
                        <a href="<?php echo esc_url($scan['refresh_url']); ?>"><?php esc_html_e('Refresh', 'notra-for-woocommerce'); ?></a>
                        <span class="notra-muted"><?php esc_html_e('This page updates every 15 seconds while the scan runs.', 'notra-for-woocommerce'); ?></span>
                        <script>setTimeout(function () { window.location.reload(); }, 15000);</script>
                    <?php endif; ?>
                </p>
            <?php endif; ?>
            <p class="notra-muted">
                <?php esc_html_e('Notra asks AI assistants the questions your shoppers ask and checks whether the answers mention your store or link to it. A scan asks every tracked prompt on every engine your project uses and uses AI credits from your Notra plan.', 'notra-for-woocommerce'); ?>
                <a href="<?php echo esc_url($view['dashboard_url']); ?>" target="_blank" rel="noopener"><?php esc_html_e('Engines and schedule', 'notra-for-woocommerce'); ?></a>
            </p>
        </div>
        <?php if (!isset($scan['error']) && !isset($scan['refresh_url'])) : ?>
            <?php Notra_Admin::form('run_scan', __('Run scan now', 'notra-for-woocommerce')); ?>
        <?php endif; ?>
    </div>
</div>

<?php if ($view['assistants']) : ?>
    <div class="notra-panel">
        <div class="notra-panel-head"><h2><?php echo esc_html(sprintf(__('By assistant, last %d days', 'notra-for-woocommerce'), $view['report_days'])); ?></h2></div>
        <table class="widefat striped">
            <thead><tr>
                <th><?php esc_html_e('Assistant', 'notra-for-woocommerce'); ?></th>
                <th class="column-number"><?php esc_html_e('Answers', 'notra-for-woocommerce'); ?></th>
                <th class="column-number"><?php esc_html_e('Mentioned you', 'notra-for-woocommerce'); ?></th>
                <th class="column-number"><?php esc_html_e('Linked to your site', 'notra-for-woocommerce'); ?></th>
                <th class="column-number"><?php esc_html_e('Average rank', 'notra-for-woocommerce'); ?></th>
            </tr></thead>
            <tbody>
                <?php foreach ($view['assistants'] as $row) : ?>
                    <tr>
                        <?php foreach ($row as $index => $cell) : ?>
                            <td<?php echo $index > 0 ? ' class="column-number"' : ''; ?>><?php echo esc_html($cell); ?></td>
                        <?php endforeach; ?>
                    </tr>
                <?php endforeach; ?>
            </tbody>
        </table>
    </div>
<?php endif; ?>

<div class="notra-panel">
    <div class="notra-panel-head">
        <h2><?php esc_html_e('Prompts', 'notra-for-woocommerce'); ?> <span class="notra-muted"><?php echo esc_html(number_format_i18n(count($view['prompts']))); ?></span></h2>
        <?php if ($view['prompts']) : ?>
            <a href="<?php echo esc_url($view['prompts_url']); ?>" target="_blank" rel="noopener"><?php esc_html_e('Full answers and sources in Notra', 'notra-for-woocommerce'); ?></a>
        <?php endif; ?>
    </div>
    <?php if ($view['answers_error'] !== '' || !$view['answers_complete']) : ?>
        <div class="notra-panel-body">
            <?php if ($view['answers_error'] !== '') : ?>
                <div class="notice notice-warning inline"><p><?php echo esc_html($view['answers_error']); ?></p></div>
            <?php endif; ?>
            <?php if (!$view['answers_complete']) : ?>
                <div class="notice notice-warning inline"><p><?php esc_html_e("Some answers couldn't be loaded. Prompts without answers here may still have them in Notra.", 'notra-for-woocommerce'); ?></p></div>
            <?php endif; ?>
        </div>
    <?php endif; ?>
    <?php if ($view['prompts']) : ?>
        <table class="widefat striped">
            <thead><tr>
                <th style="width:38%"><?php esc_html_e('Prompt', 'notra-for-woocommerce'); ?></th>
                <th><?php esc_html_e('Latest answers', 'notra-for-woocommerce'); ?></th>
                <th class="column-actions"><span class="screen-reader-text"><?php esc_html_e('Actions', 'notra-for-woocommerce'); ?></span></th>
            </tr></thead>
            <tbody>
                <?php foreach ($view['prompts'] as $prompt) : ?>
                    <tr>
                        <td>
                            <?php echo esc_html($prompt['prompt']); ?>
                            <?php if ($prompt['source'] === 'auto') : ?>
                                <span class="notra-secondary-line"><?php esc_html_e('Added by Notra from your brand', 'notra-for-woocommerce'); ?></span>
                            <?php endif; ?>
                        </td>
                        <td>
                            <div class="notra-answers">
                                <?php if (!$prompt['enabled']) : ?>
                                    <span class="notra-badge"><?php esc_html_e('Paused', 'notra-for-woocommerce'); ?></span>
                                <?php endif; ?>
                                <?php foreach ($prompt['answers'] as $badge) : ?>
                                    <span class="notra-badge notra-<?php echo esc_attr($badge['tone']); ?>" title="<?php echo esc_attr($badge['title']); ?>"><?php echo esc_html($badge['text']); ?></span>
                                <?php endforeach; ?>
                                <?php if (!$prompt['answers']) : ?>
                                    <span class="notra-muted"><?php echo $view['answers_complete'] ? esc_html__('Not asked yet', 'notra-for-woocommerce') : esc_html__('No answer loaded', 'notra-for-woocommerce'); ?></span>
                                <?php endif; ?>
                            </div>
                        </td>
                        <td class="column-actions">
                            <div class="notra-row-actions">
                                <?php
                                Notra_Admin::form('prompt_action', $prompt['enabled'] ? __('Pause', 'notra-for-woocommerce') : __('Resume', 'notra-for-woocommerce'), 'link', array('op' => $prompt['enabled'] ? 'pause' : 'resume', 'id' => $prompt['id']));
                                Notra_Admin::form('prompt_action', __('Remove', 'notra-for-woocommerce'), 'delete', array('op' => 'delete', 'id' => $prompt['id']), __('Remove this prompt? Its past answers stay in Notra.', 'notra-for-woocommerce'));
                                ?>
                            </div>
                        </td>
                    </tr>
                <?php endforeach; ?>
            </tbody>
        </table>
    <?php else : ?>
        <div class="notra-empty"><p><?php esc_html_e('No prompts yet. Add the questions your shoppers ask an AI assistant before they buy.', 'notra-for-woocommerce'); ?></p></div>
    <?php endif; ?>
    <div class="notra-panel-foot">
        <form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>" class="notra-add-form">
            <input type="hidden" name="action" value="notra_add_prompts">
            <?php wp_nonce_field('notra_add_prompts'); ?>
            <div class="notra-field">
                <label for="notra-prompts"><strong><?php esc_html_e('Add prompts', 'notra-for-woocommerce'); ?></strong></label>
                <textarea id="notra-prompts" name="prompts" rows="2" aria-describedby="notra-prompts-help" placeholder="<?php esc_attr_e('What are the best merino wool socks for hiking?', 'notra-for-woocommerce'); ?>"></textarea>
                <span id="notra-prompts-help" class="description"><?php esc_html_e('One question per line, written the way a shopper would ask an assistant.', 'notra-for-woocommerce'); ?></span>
            </div>
            <?php submit_button(__('Add prompts', 'notra-for-woocommerce'), 'secondary', 'submit', false); ?>
        </form>
    </div>
</div>

<?php if ($view['suggestions']) : ?>
    <div class="notra-panel">
        <div class="notra-panel-head"><h2><?php esc_html_e('Suggested from your search queries', 'notra-for-woocommerce'); ?></h2></div>
        <table class="widefat striped"><tbody>
            <?php foreach ($view['suggestions'] as $suggestion) : ?>
                <tr>
                    <td><?php echo esc_html($suggestion['prompt']); ?><span class="notra-secondary-line"><?php echo esc_html($suggestion['clicks']); ?></span></td>
                    <td class="column-actions">
                        <div class="notra-row-actions">
                            <?php
                            Notra_Admin::form('prompt_action', __('Track', 'notra-for-woocommerce'), 'secondary', array('op' => 'accept', 'id' => $suggestion['id']));
                            Notra_Admin::form('prompt_action', __('Dismiss', 'notra-for-woocommerce'), 'link', array('op' => 'dismiss', 'id' => $suggestion['id']));
                            ?>
                        </div>
                    </td>
                </tr>
            <?php endforeach; ?>
        </tbody></table>
    </div>
<?php endif; ?>

<?php $competitors = $view['competitors']; ?>
<div class="notra-panel">
    <div class="notra-panel-head">
        <h2><?php esc_html_e('Competitors', 'notra-for-woocommerce'); ?></h2>
        <?php if (!isset($competitors['error'])) : ?>
            <?php Notra_Admin::form('suggest_competitors', __('Find competitors for me', 'notra-for-woocommerce'), 'secondary'); ?>
        <?php endif; ?>
    </div>
    <?php if (isset($competitors['error'])) : ?>
        <div class="notra-panel-body"><div class="notice notice-warning inline"><p><?php echo esc_html($competitors['error']); ?></p></div></div>
    <?php else : ?>
        <div class="notra-panel-body">
            <p class="notra-muted"><?php echo esc_html(sprintf(__('How often answers from the last %d days name each brand, next to your store.', 'notra-for-woocommerce'), $view['report_days'])); ?></p>
        </div>
        <table class="widefat striped">
            <thead><tr>
                <th><?php esc_html_e('Brand', 'notra-for-woocommerce'); ?></th>
                <th><?php esc_html_e('Website', 'notra-for-woocommerce'); ?></th>
                <th class="column-number"><?php esc_html_e('Named in answers', 'notra-for-woocommerce'); ?></th>
                <th class="column-actions"><span class="screen-reader-text"><?php esc_html_e('Actions', 'notra-for-woocommerce'); ?></span></th>
            </tr></thead>
            <tbody>
                <tr>
                    <td><strong><?php echo esc_html($competitors['store']['name']); ?></strong></td>
                    <td><?php echo esc_html($competitors['store']['domain']); ?></td>
                    <td class="column-number"><strong><?php echo esc_html($competitors['store']['mentions']); ?></strong></td>
                    <td></td>
                </tr>
                <?php foreach ($competitors['rows'] as $competitor) : ?>
                    <tr>
                        <td><?php echo esc_html($competitor['name']); ?></td>
                        <td><?php echo esc_html((string) $competitor['domain']); ?></td>
                        <td class="column-number"><?php echo esc_html($competitor['mentions']); ?></td>
                        <td class="column-actions">
                            <?php Notra_Admin::form('remove_competitor', __('Remove', 'notra-for-woocommerce'), 'delete', array('name' => $competitor['name']), sprintf(__('Stop tracking %s?', 'notra-for-woocommerce'), $competitor['name'])); ?>
                        </td>
                    </tr>
                <?php endforeach; ?>
                <?php foreach ($competitors['suggested'] as $candidate) : ?>
                    <tr>
                        <td>
                            <?php echo esc_html($candidate['name']); ?> <span class="notra-badge"><?php esc_html_e('Suggested', 'notra-for-woocommerce'); ?></span>
                            <?php if ($candidate['description']) : ?>
                                <span class="notra-secondary-line"><?php echo esc_html($candidate['description']); ?></span>
                            <?php endif; ?>
                        </td>
                        <td><?php echo esc_html((string) $candidate['domain']); ?></td>
                        <td class="column-number notra-muted">–</td>
                        <td class="column-actions">
                            <?php Notra_Admin::form('add_competitor', __('Track', 'notra-for-woocommerce'), 'secondary', array('name' => $candidate['name'], 'domain' => (string) $candidate['domain'])); ?>
                        </td>
                    </tr>
                <?php endforeach; ?>
            </tbody>
        </table>
        <div class="notra-panel-foot">
            <form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>" class="notra-add-form">
                <input type="hidden" name="action" value="notra_add_competitor">
                <?php wp_nonce_field('notra_add_competitor'); ?>
                <div class="notra-field">
                    <label for="notra-competitor-name"><?php esc_html_e('Brand name', 'notra-for-woocommerce'); ?></label>
                    <input id="notra-competitor-name" name="name" type="text" required>
                </div>
                <div class="notra-field">
                    <label for="notra-competitor-domain"><?php esc_html_e('Website (optional)', 'notra-for-woocommerce'); ?></label>
                    <input id="notra-competitor-domain" name="domain" type="text" placeholder="example.com">
                </div>
                <?php submit_button(__('Add competitor', 'notra-for-woocommerce'), 'secondary', 'submit', false); ?>
            </form>
        </div>
    <?php endif; ?>
</div>

<?php

if (!defined('ABSPATH')) {
    exit;
}

if ($error !== '') : ?>
    <div class="notice notice-warning inline"><p><?php echo esc_html($error); ?></p></div>
    <?php return; ?>
<?php elseif ($view === null) : ?>
    <div class="notice notice-info inline" style="margin-top:16px"><p>
        <?php esc_html_e('Connect Notra to choose the questions it asks ChatGPT, Gemini, Claude and other assistants, and to see whether they recommend your store.', 'notra-for-woocommerce'); ?>
        <a href="<?php echo esc_url(Notra_Admin::url('settings')); ?>"><?php esc_html_e('Connect Notra', 'notra-for-woocommerce'); ?></a>
    </p></div>
    <?php return; ?>
<?php endif; ?>

<p>
    <?php esc_html_e('Notra asks AI assistants the questions your shoppers ask and checks whether the answers mention your store or link to it.', 'notra-for-woocommerce'); ?>
    <a href="<?php echo esc_url($view['dashboard_url']); ?>" target="_blank" rel="noopener"><?php esc_html_e('Change engines, languages and the scan schedule in Notra', 'notra-for-woocommerce'); ?></a>
</p>

<h2><?php esc_html_e('Scans', 'notra-for-woocommerce'); ?></h2>
<?php $scan = $view['scan']; ?>
<?php if (isset($scan['error'])) : ?>
    <div class="notice notice-warning inline"><p><?php echo esc_html($scan['error']); ?></p></div>
<?php else : ?>
    <p>
        <?php if (isset($scan['badge'])) : ?>
            <span class="notra-badge notra-<?php echo esc_attr($scan['tone']); ?>"><?php echo esc_html($scan['badge']); ?></span>
        <?php endif; ?>
        <?php echo esc_html($scan['text']); ?>
        <?php if (isset($scan['refresh_url'])) : ?>
            <a href="<?php echo esc_url($scan['refresh_url']); ?>"><?php esc_html_e('Refresh', 'notra-for-woocommerce'); ?></a>
        <?php endif; ?>
    </p>
    <?php if (!isset($scan['refresh_url'])) : ?>
        <?php Notra_Admin::form('run_scan', __('Run scan now', 'notra-for-woocommerce')); ?>
        <p class="description"><?php esc_html_e('A scan asks every tracked prompt on every engine your project uses, and uses AI credits from your Notra plan.', 'notra-for-woocommerce'); ?></p>
    <?php endif; ?>
<?php endif; ?>

<?php if ($view['assistants']) : ?>
    <h2><?php echo esc_html(sprintf(__('By assistant, last %d days', 'notra-for-woocommerce'), $view['report_days'])); ?></h2>
    <table class="widefat striped" style="max-width:760px">
        <thead><tr>
            <th><?php esc_html_e('Assistant', 'notra-for-woocommerce'); ?></th>
            <th><?php esc_html_e('Answers', 'notra-for-woocommerce'); ?></th>
            <th><?php esc_html_e('Mentioned you', 'notra-for-woocommerce'); ?></th>
            <th><?php esc_html_e('Linked to your site', 'notra-for-woocommerce'); ?></th>
            <th><?php esc_html_e('Average rank', 'notra-for-woocommerce'); ?></th>
        </tr></thead>
        <tbody>
            <?php foreach ($view['assistants'] as $row) : ?>
                <tr>
                    <?php foreach ($row as $cell) : ?>
                        <td><?php echo esc_html($cell); ?></td>
                    <?php endforeach; ?>
                </tr>
            <?php endforeach; ?>
        </tbody>
    </table>
<?php endif; ?>

<h2><?php echo esc_html(sprintf(__('Prompts (%d)', 'notra-for-woocommerce'), count($view['prompts']))); ?></h2>
<?php if ($view['answers_error'] !== '') : ?>
    <div class="notice notice-warning inline"><p><?php echo esc_html($view['answers_error']); ?></p></div>
<?php endif; ?>
<?php if (!$view['answers_complete']) : ?>
    <div class="notice notice-warning inline"><p><?php esc_html_e("Some answers couldn't be loaded. Prompts without answers here may still have them in Notra.", 'notra-for-woocommerce'); ?></p></div>
<?php endif; ?>
<?php if ($view['prompts']) : ?>
    <table class="widefat striped">
        <thead><tr>
            <th style="width:40%"><?php esc_html_e('Prompt', 'notra-for-woocommerce'); ?></th>
            <th><?php esc_html_e('Latest answers', 'notra-for-woocommerce'); ?></th>
            <th style="width:210px"></th>
        </tr></thead>
        <tbody>
            <?php foreach ($view['prompts'] as $prompt) : ?>
                <tr>
                    <td>
                        <?php echo esc_html($prompt['prompt']); ?>
                        <?php if ($prompt['source'] === 'auto') : ?>
                            <br><span class="notra-muted"><?php esc_html_e('Added by Notra from your brand', 'notra-for-woocommerce'); ?></span>
                        <?php endif; ?>
                    </td>
                    <td>
                        <?php if (!$prompt['enabled']) : ?>
                            <span class="notra-badge"><?php esc_html_e('Paused', 'notra-for-woocommerce'); ?></span>
                        <?php endif; ?>
                        <?php if ($prompt['answers']) : ?>
                            <div class="notra-answers">
                                <?php foreach ($prompt['answers'] as $badge) : ?>
                                    <span class="notra-badge notra-<?php echo esc_attr($badge['tone']); ?>" title="<?php echo esc_attr($badge['title']); ?>"><?php echo esc_html($badge['text']); ?></span>
                                <?php endforeach; ?>
                            </div>
                        <?php else : ?>
                            <span class="notra-muted"><?php echo $view['answers_complete'] ? esc_html__('Not asked yet', 'notra-for-woocommerce') : esc_html__('No answer loaded', 'notra-for-woocommerce'); ?></span>
                        <?php endif; ?>
                    </td>
                    <td class="notra-row-actions">
                        <?php
                        Notra_Admin::form('prompt_action', $prompt['enabled'] ? __('Pause', 'notra-for-woocommerce') : __('Resume', 'notra-for-woocommerce'), 'secondary small', array('op' => $prompt['enabled'] ? 'pause' : 'resume', 'id' => $prompt['id']));
                        Notra_Admin::form('prompt_action', __('Remove', 'notra-for-woocommerce'), 'secondary small', array('op' => 'delete', 'id' => $prompt['id']), __('Remove this prompt? Its past answers stay in Notra.', 'notra-for-woocommerce'));
                        ?>
                    </td>
                </tr>
            <?php endforeach; ?>
        </tbody>
    </table>
    <p><a href="<?php echo esc_url($view['prompts_url']); ?>" target="_blank" rel="noopener"><?php esc_html_e('Read full answers and sources in Notra', 'notra-for-woocommerce'); ?></a></p>
<?php endif; ?>

<form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>" style="max-width:760px">
    <input type="hidden" name="action" value="notra_add_prompts">
    <?php wp_nonce_field('notra_add_prompts'); ?>
    <p><label for="notra-prompts"><strong><?php esc_html_e('Add prompts', 'notra-for-woocommerce'); ?></strong></label><br>
        <span class="description"><?php esc_html_e('One question per line, written the way a shopper would ask an assistant.', 'notra-for-woocommerce'); ?></span></p>
    <textarea id="notra-prompts" name="prompts" rows="3" class="large-text" placeholder="<?php esc_attr_e('What are the best merino wool socks for hiking?', 'notra-for-woocommerce'); ?>"></textarea>
    <?php submit_button(__('Add prompts', 'notra-for-woocommerce'), 'secondary', 'submit', false); ?>
</form>

<?php if ($view['suggestions']) : ?>
    <h3><?php esc_html_e('Suggested from your search queries', 'notra-for-woocommerce'); ?></h3>
    <table class="widefat striped" style="max-width:760px"><tbody>
        <?php foreach ($view['suggestions'] as $suggestion) : ?>
            <tr>
                <td><?php echo esc_html($suggestion['prompt']); ?><br><span class="notra-muted"><?php echo esc_html($suggestion['clicks']); ?></span></td>
                <td class="notra-row-actions" style="width:200px">
                    <?php
                    Notra_Admin::form('prompt_action', __('Track', 'notra-for-woocommerce'), 'primary small', array('op' => 'accept', 'id' => $suggestion['id']));
                    Notra_Admin::form('prompt_action', __('Dismiss', 'notra-for-woocommerce'), 'secondary small', array('op' => 'dismiss', 'id' => $suggestion['id']));
                    ?>
                </td>
            </tr>
        <?php endforeach; ?>
    </tbody></table>
<?php endif; ?>

<h2><?php esc_html_e('Competitors', 'notra-for-woocommerce'); ?></h2>
<?php $competitors = $view['competitors']; ?>
<?php if (isset($competitors['error'])) : ?>
    <div class="notice notice-warning inline"><p><?php echo esc_html($competitors['error']); ?></p></div>
    <?php return; ?>
<?php endif; ?>
<p><?php echo esc_html(sprintf(__('Notra counts how often answers from the last %d days name these brands, so you can compare them with your store.', 'notra-for-woocommerce'), $view['report_days'])); ?></p>
<?php if ($competitors['rows']) : ?>
    <table class="widefat striped" style="max-width:760px">
        <thead><tr>
            <th><?php esc_html_e('Brand', 'notra-for-woocommerce'); ?></th>
            <th><?php esc_html_e('Website', 'notra-for-woocommerce'); ?></th>
            <th><?php esc_html_e('Named in answers', 'notra-for-woocommerce'); ?></th>
            <th></th>
        </tr></thead>
        <tbody>
            <tr>
                <td><strong><?php echo esc_html($competitors['store']['name']); ?></strong></td>
                <td><?php echo esc_html($competitors['store']['domain']); ?></td>
                <td><?php echo esc_html($competitors['store']['mentions']); ?></td>
                <td></td>
            </tr>
            <?php foreach ($competitors['rows'] as $competitor) : ?>
                <tr>
                    <td><?php echo esc_html($competitor['name']); ?></td>
                    <td><?php echo esc_html((string) $competitor['domain']); ?></td>
                    <td><?php echo esc_html($competitor['mentions']); ?></td>
                    <td class="notra-row-actions" style="width:110px">
                        <?php Notra_Admin::form('remove_competitor', __('Remove', 'notra-for-woocommerce'), 'secondary small', array('name' => $competitor['name']), sprintf(__('Stop tracking %s?', 'notra-for-woocommerce'), $competitor['name'])); ?>
                    </td>
                </tr>
            <?php endforeach; ?>
        </tbody>
    </table>
<?php endif; ?>

<form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>" style="margin-top:12px">
    <input type="hidden" name="action" value="notra_add_competitor">
    <?php wp_nonce_field('notra_add_competitor'); ?>
    <label for="notra-competitor-name" class="screen-reader-text"><?php esc_html_e('Competitor name', 'notra-for-woocommerce'); ?></label>
    <input id="notra-competitor-name" name="name" type="text" placeholder="<?php esc_attr_e('Brand name', 'notra-for-woocommerce'); ?>" required>
    <label for="notra-competitor-domain" class="screen-reader-text"><?php esc_html_e('Competitor website', 'notra-for-woocommerce'); ?></label>
    <input id="notra-competitor-domain" name="domain" type="text" placeholder="<?php esc_attr_e('example.com (optional)', 'notra-for-woocommerce'); ?>">
    <?php submit_button(__('Add competitor', 'notra-for-woocommerce'), 'secondary', 'submit', false); ?>
</form>
<p><?php Notra_Admin::form('suggest_competitors', __('Find competitors for me', 'notra-for-woocommerce'), 'secondary'); ?></p>

<?php if ($competitors['suggested']) : ?>
    <table class="widefat striped" style="max-width:760px">
        <thead><tr>
            <th><?php esc_html_e('Suggested competitor', 'notra-for-woocommerce'); ?></th>
            <th><?php esc_html_e('Website', 'notra-for-woocommerce'); ?></th>
            <th></th>
        </tr></thead>
        <tbody>
            <?php foreach ($competitors['suggested'] as $candidate) : ?>
                <tr>
                    <td>
                        <?php echo esc_html($candidate['name']); ?>
                        <?php if ($candidate['description']) : ?>
                            <br><span class="notra-muted"><?php echo esc_html($candidate['description']); ?></span>
                        <?php endif; ?>
                    </td>
                    <td><?php echo esc_html((string) $candidate['domain']); ?></td>
                    <td class="notra-row-actions" style="width:90px">
                        <?php Notra_Admin::form('add_competitor', __('Track', 'notra-for-woocommerce'), 'primary small', array('name' => $candidate['name'], 'domain' => (string) $candidate['domain'])); ?>
                    </td>
                </tr>
            <?php endforeach; ?>
        </tbody>
    </table>
<?php endif; ?>

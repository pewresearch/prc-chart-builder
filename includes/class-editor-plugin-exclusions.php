<?php
/**
 * Keeps unrelated editor plugins out of the chart editing interface.
 *
 * @package PRC\Platform\Chart_Builder
 */

declare(strict_types=1);

namespace PRC\Platform\Chart_Builder;

/**
 * Removes other plugins' editor panels from the chart and chart template editors.
 *
 * To hide another plugin's panel on charts, add its script/style handle to HANDLES.
 */
class Editor_Plugin_Exclusions {

	/**
	 * Editor script and style handles that must not load on chart post types.
	 *
	 * @var string[]
	 */
	private const HANDLES = array(
		// PRC Attachments Inspector: Attachments panel.
		'prc-platform-attachments-panel',
		// PRC Attachments Inspector: Image Mismatch.
		'prc-platform-image-mismatch',
		// PRC Schema Academic Identity: DOI inspector panel.
		'prc-academic-identity-inspector-panel',
		// PRC Schema SEO: Search and Social panel.
		'prc-schema-seo-block-editor',
		// Parse.ly (VIP-provided): Content Helper editor sidebar.
		'wp-parsely-block-content-helper',
	);

	/**
	 * Register the late dequeue, after other plugins have enqueued at the default priority.
	 */
	public function __construct() {
		add_action( 'enqueue_block_editor_assets', array( $this, 'dequeue_excluded_assets' ), 100 );
	}

	/**
	 * Dequeue the excluded handles when a chart post type is being edited.
	 *
	 * @hook enqueue_block_editor_assets
	 */
	public function dequeue_excluded_assets(): void {
		$screen = get_current_screen();
		if ( ! $screen || ! in_array( $screen->post_type, array( Content_Type::$post_type, Chart_Template_Post_Type::POST_TYPE ), true ) ) {
			return;
		}

		foreach ( self::HANDLES as $handle ) {
			wp_dequeue_script( $handle );
			wp_dequeue_style( $handle );
		}
	}
}

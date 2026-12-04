<?php
/**
 * PNG Export Orchestrator
 *
 * Hooks into the PRC post-publish pipeline to detect when a chart's
 * rendering attributes have changed, then schedules an async Action Scheduler
 * job to call the ScreenshotOne API and save the resulting PNG to the
 * media library as the chart's featured image and pre-JS fallback.
 *
 * Storage model:
 *  - _thumbnail_id          WordPress featured image (set via set_post_thumbnail())
 *  - _chart_attributes_hash Post meta on chart CPT post (change detection)
 *
 * @package PRC\Platform\Chart_Builder
 */

namespace PRC\Platform\Chart_Builder;

/**
 * PNG Export Orchestrator
 */
class PNG_Export {

	/**
	 * Action Scheduler hook for async PNG generation.
	 *
	 * @var string
	 */
	const ACTION_HOOK = 'prc_chart_generate_png';

	/**
	 * Action Scheduler group name.
	 *
	 * @var string
	 */
	const ACTION_GROUP = 'prc-chart-builder';

	/**
	 * Attachment post meta: screenshot provider slug.
	 *
	 * @var string
	 */
	public const ATTACHMENT_PROVIDER_META_KEY = '_prc_chart_screenshot_provider';

	/**
	 * Signed-fetch purpose for screenshot service fetches of unpublished charts.
	 *
	 * @var string
	 */
	public const SIGNED_FETCH_PURPOSE = 'chart-export';

	/**
	 * Chart statuses that may get a PNG. Unpublished charts are fetched through a signed URL.
	 *
	 * @var string[]
	 */
	public const GENERATABLE_STATUSES = array( 'publish', 'draft', 'future', 'pending' );

	/**
	 * IO attribute keys that are outputs of the PNG/SVG export process itself
	 * and must be excluded from the change-detection hash. These are written
	 * back to block attributes after export, so including them would cause
	 * every save after PNG generation to appear as a change.
	 *
	 * Everything else in io (colorValue, customColors, elementHasStroke,
	 * isCustomChart, customAttributes, availableCategories, chartData, etc.)
	 * directly affects chart rendering and IS included in the hash.
	 *
	 * @var string[]
	 */
	const IO_HASH_EXCLUDED_KEYS = array(
		// PNG export outputs.
		'pngUrl',
		'pngId',
		'pngGeneratedAt',
		'pngAttributesHash',
		// SVG export outputs.
		'svgUrl',
		'svgId',
		'svgGeneratedAt',
		'svgAttributesHash',
		// Static image outputs (set when a user uploads a static image).
		'staticImageUrl',
		'staticImageId',
		'staticImageInnerHTML',
	);

	/**
	 * The Screenshot_Service instance.
	 *
	 * @var Screenshot_Service
	 */
	private $screenshot_service;

	/**
	 * Constructor.
	 *
	 * @param Loader             $loader             The loader instance.
	 * @param Screenshot_Service $screenshot_service The screenshot service.
	 */
	public function __construct( $loader, Screenshot_Service $screenshot_service ) {
		$this->screenshot_service = $screenshot_service;

		// Hook into the post-publish pipeline for chart posts.
		$loader->add_action( 'prc_platform_on_chart_publish', $this, 'maybe_schedule_png_generation' );
		$loader->add_action( 'prc_platform_on_chart_update', $this, 'maybe_schedule_png_generation' );
		$loader->add_action( 'prc_platform_on_pre_publish', $this, 'pre_generate_referenced_chart_pngs' );

		// Expose a REST endpoint so editors can force-schedule PNG regeneration.
		$loader->add_action( 'rest_api_init', $this, 'register_rest_routes' );

		// Register the Action Scheduler callback. Must be registered on every
		// request (not just WP-CLI) so the hook is available when AS processes
		// queued jobs. Mirrors the pattern in prc-pdf-extraction.
		self::register_action_hook( $this );

		add_filter( 'attachment_fields_to_edit', array( $this, 'add_attachment_fields' ), 10, 2 );
		add_filter( 'jetpack_sync_prevent_sending_post_data', array( $this, 'prevent_jetpack_sync_post_data' ), 10, 2 );
	}

	/**
	 * Send Jetpack Sync only a checksum stub for the hidden PNG attachments this
	 * class generates. WordPress.com does not use them.
	 *
	 * Cheap checks run first. They need no query once the post is cached. The
	 * hidden-term lookup runs only for PNGs attached to a chart.
	 *
	 * @param bool  $prevent Whether post data is already blocked.
	 * @param mixed $post    Post about to be synced.
	 * @return bool
	 *
	 * @hook jetpack_sync_prevent_sending_post_data
	 */
	public function prevent_jetpack_sync_post_data( $prevent, $post ): bool {
		if ( $prevent ) {
			return true;
		}

		if ( ! $post instanceof \WP_Post
			|| 'attachment' !== $post->post_type
			|| 'image/png' !== $post->post_mime_type
			|| 0 >= $post->post_parent
			|| ! in_array( get_post_type( $post->post_parent ), array( Content_Type::$post_type, Chart_Template_Post_Type::POST_TYPE ), true )
		) {
			return false;
		}

		return has_term( 'hidden', '_media_visibility', $post );
	}

	/**
	 * Register the Action Scheduler hook so the queue processor can invoke
	 * generate_png() when a job is dequeued.
	 *
	 * Separated from the constructor to mirror the explicit init() pattern
	 * used in prc-pdf-extraction, making the registration intent clear.
	 *
	 * @param PNG_Export $instance The instance whose generate_png() will handle the action.
	 */
	public static function register_action_hook( PNG_Export $instance ): void {
		add_action( self::ACTION_HOOK, array( $instance, 'generate_png' ), 10, 1 );
	}

	/**
	 * Extract the first prc-chart-builder/chart block from post content.
	 *
	 * Searches top-level blocks first, then descends one level into inner
	 * blocks to find the chart inside a controller block.
	 *
	 * @param string $post_content Raw post content.
	 * @return array|null Block array or null if not found.
	 */
	public static function get_chart_block( string $post_content ): ?array {
		$blocks = parse_blocks( $post_content );

		foreach ( $blocks as $block ) {
			if ( 'prc-chart-builder/chart' === $block['blockName'] ) {
				return $block;
			}
			// Chart is nested inside prc-chart-builder/controller.
			if ( ! empty( $block['innerBlocks'] ) ) {
				foreach ( $block['innerBlocks'] as $inner ) {
					if ( 'prc-chart-builder/chart' === $inner['blockName'] ) {
						return $inner;
					}
				}
			}
		}

		return null;
	}

	/**
	 * Build a safe filename stem from chart post title for PNG media uploads.
	 * Strips punctuation; keeps letters, digits, hyphens, and underscores.
	 *
	 * @param string $raw Chart title or empty string.
	 * @return string Non-empty slug.
	 */
	private function sanitize_png_filename_stem( string $raw ): string {
		$s = strtolower( $raw );
		$s = preg_replace( '/\s+/u', '_', $s );
		$s = preg_replace( '/[^\p{L}\p{N}\-_]/u', '', $s );
		$s = preg_replace( '/_+/u', '_', $s );
		$s = preg_replace( '/^[\-_]+|[\-_]+$/u', '', $s );
		return '' !== $s ? $s : 'chart';
	}

	/**
	 * Compute a change-detection hash from chart block attributes.
	 *
	 * Strips image/export-related io keys that don't affect visual rendering
	 * so that saving a new PNG does not immediately trigger another regeneration.
	 *
	 * @param array $attrs Block attributes array.
	 * @return string MD5 hash.
	 */
	public function compute_attributes_hash( array $attrs ): string {
		// Deep-strip non-rendering io keys.
		if ( isset( $attrs['io'] ) && is_array( $attrs['io'] ) ) {
			foreach ( self::IO_HASH_EXCLUDED_KEYS as $key ) {
				unset( $attrs['io'][ $key ] );
			}
		}

		// Also strip internal migration fields.
		unset( $attrs['_legacy'], $attrs['_v1Original'], $attrs['_migrationMeta'] );

		return md5( wp_json_encode( $attrs ) );
	}

	/**
	 * Check whether a PNG generation action is already pending or running for a post.
	 *
	 * Uses as_get_scheduled_actions with explicit status checks (PENDING + RUNNING)
	 * so a currently-executing job also blocks duplicate scheduling.
	 *
	 * @param int $post_id Chart post ID.
	 * @return bool
	 */
	private function is_action_pending( int $post_id ): bool {
		if ( ! function_exists( 'as_get_scheduled_actions' ) ) {
			return false;
		}

		$actions = as_get_scheduled_actions(
			array(
				'hook'                  => self::ACTION_HOOK,
				'status'                => array(
					\ActionScheduler_Store::STATUS_PENDING,
					\ActionScheduler_Store::STATUS_RUNNING,
				),
				'group'                 => self::ACTION_GROUP,
				'args'                  => array( 'post_id' => $post_id ),
				'partial_args_matching' => 'like',
				'per_page'              => 1,
				'offset'                => 0,
			),
			'ids'
		);

		return ! empty( $actions );
	}

	/**
	 * Schedule PNG generation when a chart publishes or updates.
	 *
	 * @hook prc_platform_on_chart_publish
	 * @hook prc_platform_on_chart_update
	 *
	 * @param \WP_Post $ref_post The chart post object from the pipeline.
	 */
	public function maybe_schedule_png_generation( $ref_post ): void {
		$this->schedule_png( (int) $ref_post->ID );
	}

	/**
	 * Queue PNGs for the charts a scheduled post embeds, before the post and charts publish.
	 *
	 * Charts stay unpublished; generate_png() fetches them through a signed URL.
	 * When the charts publish, maybe_schedule_png_generation() regenerates only
	 * the ones whose attributes changed since this capture.
	 *
	 * @hook prc_platform_on_pre_publish
	 *
	 * @param object $ref_post Scheduled post from the pipeline.
	 */
	public function pre_generate_referenced_chart_pngs( $ref_post ): void {
		if ( ! isset( $ref_post->post_content ) ) {
			return;
		}

		foreach ( array_unique( Synced_Chart::extract_synced_chart_refs( (string) $ref_post->post_content ) ) as $chart_id ) {
			$this->schedule_png( (int) $chart_id );
		}
	}

	/**
	 * Queue an async PNG capture for a chart when its rendering attributes changed.
	 *
	 * Skips when Action Scheduler or the screenshot service is unavailable, the
	 * post is not a chart in a generatable status, the chart block is missing,
	 * the attributes hash matches the last capture, or a job is already queued.
	 *
	 * @param int $chart_id Chart post ID.
	 * @return bool Whether a job was queued.
	 */
	public function schedule_png( int $chart_id ): bool {
		if ( ! function_exists( 'as_enqueue_async_action' ) || ! $this->screenshot_service->is_configured() ) {
			return false;
		}

		$chart = get_post( $chart_id );
		if ( ! $chart instanceof \WP_Post || Content_Type::$post_type !== $chart->post_type || ! in_array( $chart->post_status, self::GENERATABLE_STATUSES, true ) ) {
			return false;
		}

		$chart_block = self::get_chart_block( $chart->post_content );
		if ( null === $chart_block ) {
			return false;
		}

		$new_hash = $this->compute_attributes_hash( $chart_block['attrs'] ?? array() );
		if ( get_post_meta( $chart_id, '_chart_attributes_hash', true ) === $new_hash || $this->is_action_pending( $chart_id ) ) {
			return false;
		}

		as_enqueue_async_action(
			self::ACTION_HOOK,
			array( 'post_id' => $chart_id ),
			self::ACTION_GROUP
		);

		return true;
	}

	/**
	 * URL the screenshot service captures for a chart.
	 *
	 * Published charts use the /export/ endpoint. Core gives unpublished charts
	 * plain `?post_type=chart&p=ID` permalinks, so they get `export` as a query
	 * arg plus a signed-fetch ticket instead.
	 *
	 * @param \WP_Post $post     Chart post.
	 * @param string   $base_url Optional origin that replaces the site URL.
	 */
	public static function get_export_url( \WP_Post $post, string $base_url = '' ): string {
		$permalink = (string) get_permalink( $post );
		$is_public = is_post_publicly_viewable( $post );
		$url       = $is_public ? trailingslashit( $permalink ) . 'export/' : add_query_arg( 'export', '1', $permalink );

		if ( '' !== $base_url ) {
			$url = rtrim( $base_url, '/' ) . substr( $url, strlen( rtrim( site_url(), '/' ) ) );
		}

		return $is_public ? $url : \PRC\Primitives\Signed_Fetch\sign_url( $url, self::SIGNED_FETCH_PURPOSE, (int) $post->ID );
	}

	/**
	 * Action Scheduler callback: generate and store the chart PNG.
	 *
	 * Throwing an exception causes Action Scheduler to mark the job as failed
	 * and schedule an automatic retry.
	 *
	 * @param int    $post_id              Chart post ID.
	 * @param string $base_url             Optional origin rewrite for the export URL.
	 * @param string $export_url_override  Optional full export URL override.
	 * @throws \RuntimeException When screenshot or media sideload fails.
	 */
	public function generate_png( int $post_id, string $base_url = '', string $export_url_override = '' ): void {
		$post = get_post( $post_id );
		if ( ! $post || ! in_array( $post->post_status, self::GENERATABLE_STATUSES, true ) ) {
			return;
		}

		// An explicit override (local testing against alpha URLs) wins.
		$export_url = ! empty( $export_url_override ) ? $export_url_override : self::get_export_url( $post, $base_url );

		// Extract chart dimensions from block attributes.
		$chart_block = self::get_chart_block( $post->post_content );
		if ( null === $chart_block ) {
			throw new \RuntimeException( 'Chart block not found in post content.' );
		}
		$layout       = $chart_block['attrs']['layout'] ?? array();
		$settings     = Screenshot_Settings::get_settings();
		$chart_width  = isset( $layout['width'] ) ? (int) $layout['width'] : (int) $settings['default_chart_width'];
		$chart_height = isset( $layout['height'] ) ? (int) $layout['height'] : (int) $settings['default_chart_height'];

		// Compute hash before the screenshot so we can store it on success.
		$new_hash = $this->compute_attributes_hash( $chart_block['attrs'] ?? array() );

		// Call the ScreenshotOne API.
		$png_binary = $this->screenshot_service->take( $export_url, $chart_width, $chart_height );

		if ( is_wp_error( $png_binary ) ) {
			// phpcs:ignore WordPress.PHP.DevelopmentFunctions.error_log_error_log
			error_log(
				sprintf(
					'prc-chart-builder: PNG generation failed for post %d: %s',
					$post_id,
					$png_binary->get_error_message()
				)
			);
			throw new \RuntimeException( $png_binary->get_error_message() );
		}

		// Write binary to a temp file for media_handle_sideload().
		$tmp_file = wp_tempnam( "chart-{$post_id}.png" );
		// phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_file_put_contents, WordPressVIPMinimum.Functions.RestrictedFunctions.file_ops_file_put_contents -- wp_tempnam() file in /tmp.
		file_put_contents( $tmp_file, $png_binary );

		$chart_title = isset( $chart_block['attrs']['metadata']['title'] ) ? (string) $chart_block['attrs']['metadata']['title'] : '';
		$raw         = '' !== trim( $chart_title ) ? $chart_title : (string) $post->post_title;
		$stem        = $this->sanitize_png_filename_stem( $raw );
		$file_array  = array(
			'name'     => sprintf( '%s-%d-%d.png', $stem, $post_id, time() ),
			'tmp_name' => $tmp_file,
			'type'     => 'image/png',
			'error'    => 0,
			'size'     => filesize( $tmp_file ),
		);

		// Sideload into the media library, attached to the chart post.
		$attachment_id = media_handle_sideload( $file_array, $post_id );

		// Clean up temp file regardless of outcome.
		@unlink( $tmp_file ); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged, WordPressVIPMinimum.Functions.RestrictedFunctions.file_ops_unlink -- wp_tempnam() file in /tmp.

		if ( is_wp_error( $attachment_id ) ) {
			// phpcs:ignore WordPress.PHP.DevelopmentFunctions.error_log_error_log
			error_log(
				sprintf(
					'prc-chart-builder: media_handle_sideload failed for post %d: %s',
					$post_id,
					$attachment_id->get_error_message()
				)
			);
			throw new \RuntimeException( $attachment_id->get_error_message() );
		}

		// Tag the attachment as hidden so it is excluded from the media library UI.
		wp_set_object_terms( $attachment_id, 'hidden', '_media_visibility' );

		$this->store_screenshot_attachment_meta( (int) $attachment_id );

		$this->release_replaced_preview( $post_id, (int) get_post_thumbnail_id( $post_id ), (int) $attachment_id );

		update_post_meta( $post_id, '_chart_attributes_hash', $new_hash );

		// The featured image is the canonical reference to the server-generated PNG.
		set_post_thumbnail( $post_id, $attachment_id );
	}

	/**
	 * Delete the preview a new capture replaces, unless another post still uses it.
	 *
	 * Duplicated posts and copied meta can share one featured image. Deleting it
	 * would break the other post's preview.
	 *
	 * @param int $post_id       Post that was captured.
	 * @param int $previous_id   Attachment ID the post used before this capture.
	 * @param int $replacement_id Attachment ID that replaces it.
	 * @return bool True when the attachment was deleted.
	 */
	public static function release_replaced_preview( int $post_id, int $previous_id, int $replacement_id ): bool {
		if ( $previous_id <= 0 || $previous_id === $replacement_id ) {
			return false;
		}

		$other_users = get_posts(
			array(
				'post_type'        => array_values( get_post_types() ),
				'post_status'      => 'any',
				'posts_per_page'   => 2,
				'fields'           => 'ids',
				'meta_key'         => '_thumbnail_id', // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key -- One bounded lookup per capture, in a background job.
				'meta_value'       => $previous_id, // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_value -- One bounded lookup per capture, in a background job.
				'no_found_rows'    => true,
				'suppress_filters' => false,
			)
		);

		if ( ! empty( array_diff( array_map( 'intval', $other_users ), array( $post_id ) ) ) ) {
			return false;
		}

		return false !== wp_delete_attachment( $previous_id, true );
	}

	/**
	 * Persist the provider slug on a captured PNG attachment.
	 *
	 * @param int $attachment_id Sideloaded attachment ID.
	 */
	private function store_screenshot_attachment_meta( int $attachment_id ): void {
		$meta = $this->screenshot_service->get_last_capture_meta();
		if ( ! is_array( $meta ) || empty( $meta['provider'] ) ) {
			return;
		}

		update_post_meta(
			$attachment_id,
			self::ATTACHMENT_PROVIDER_META_KEY,
			sanitize_key( (string) $meta['provider'] )
		);
	}

	/**
	 * Show the screenshot provider on attachments in the media modal.
	 *
	 * @param array    $fields Attachment fields.
	 * @param \WP_Post $post   Attachment post.
	 * @return array
	 */
	public function add_attachment_fields( array $fields, $post ): array {
		if ( ! $post instanceof \WP_Post ) {
			return $fields;
		}

		$provider = get_post_meta( $post->ID, self::ATTACHMENT_PROVIDER_META_KEY, true );
		if ( ! is_string( $provider ) || '' === $provider ) {
			return $fields;
		}

		$fields['prc_chart_screenshot_provider'] = array(
			'label' => __( 'Screenshot provider', 'prc-chart-builder' ),
			'input' => 'html',
			'html'  => '<span>' . esc_html( $provider ) . '</span>',
		);

		return $fields;
	}

	/**
	 * Register REST routes for editor-side PNG regeneration.
	 *
	 * @hook rest_api_init
	 */
	public function register_rest_routes(): void {
		register_rest_route(
			'prc-chart-builder/v1',
			'/chart/(?P<id>\d+)/regenerate-png',
			array(
				'methods'             => \WP_REST_Server::CREATABLE,
				'callback'            => array( $this, 'handle_force_regenerate_rest' ),
				'permission_callback' => function () {
					return current_user_can( 'edit_posts' );
				},
				'args'                => array(
					'id' => array(
						'required'          => true,
						'type'              => 'integer',
						'sanitize_callback' => 'absint',
					),
				),
			)
		);
	}

	/**
	 * REST callback: force-schedule PNG regeneration for a chart post.
	 *
	 * Clears the stored attributes hash so that the next publish/update also
	 * triggers a fresh capture, then immediately enqueues an async Action
	 * Scheduler job if one is not already pending.
	 *
	 * @param \WP_REST_Request $request REST request.
	 * @return \WP_REST_Response|\WP_Error
	 */
	public function handle_force_regenerate_rest( \WP_REST_Request $request ): \WP_REST_Response|\WP_Error {
		if ( ! function_exists( 'as_enqueue_async_action' ) ) {
			return new \WP_Error(
				'action_scheduler_unavailable',
				__( 'Action Scheduler is not available.', 'prc-chart-builder' ),
				array( 'status' => 503 )
			);
		}

		$post_id = $request->get_param( 'id' );
		$post    = get_post( $post_id );

		if ( ! $post || Content_Type::$post_type !== $post->post_type ) {
			return new \WP_Error(
				'invalid_chart',
				__( 'Chart not found.', 'prc-chart-builder' ),
				array( 'status' => 404 )
			);
		}

		if ( ! $this->screenshot_service->is_configured() ) {
			return new \WP_Error(
				'service_not_configured',
				__( 'Screenshot service is not configured.', 'prc-chart-builder' ),
				array( 'status' => 503 )
			);
		}

		// Clear the stored hash so the next save also triggers regeneration.
		delete_post_meta( $post_id, '_chart_attributes_hash' );

		// Schedule immediately unless a job is already in the queue.
		$scheduled = false;
		if ( ! $this->is_action_pending( $post_id ) ) {
			as_enqueue_async_action(
				self::ACTION_HOOK,
				array( 'post_id' => $post_id ),
				self::ACTION_GROUP
			);
			$scheduled = true;
		}

		return new \WP_REST_Response(
			array(
				'scheduled' => $scheduled,
				'post_id'   => $post_id,
			),
			200
		);
	}
}

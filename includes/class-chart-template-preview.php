<?php
/**
 * Browser-captured preview image for chart templates.
 *
 * Templates have no public page, so no screenshot service can render them. The
 * editor captures the chart in the browser and uploads the PNG here.
 *
 * @package PRC\Platform\Chart_Builder
 */

declare(strict_types=1);

namespace PRC\Platform\Chart_Builder;

use WP_Error;
use WP_Post;
use WP_REST_Request;
use WP_REST_Response;
use WP_REST_Server;

/**
 * Stores an uploaded PNG as a template's featured image.
 */
class Chart_Template_Preview {

	/**
	 * Largest accepted upload in bytes.
	 *
	 * @var int
	 */
	public const MAX_BYTES = 5242880;

	/**
	 * Value stored in the attachment provider meta for browser captures.
	 *
	 * @var string
	 */
	public const PROVIDER = 'browser';

	/**
	 * REST namespace.
	 *
	 * @var string
	 */
	private const REST_NAMESPACE = 'prc-chart-builder/v1';

	/**
	 * PNG file signature.
	 *
	 * @var string
	 */
	private const PNG_SIGNATURE = "\x89PNG\r\n\x1a\n";

	/**
	 * Hook the REST route.
	 *
	 * @param mixed $loader Loader object.
	 */
	public function __construct( $loader ) {
		$loader->add_action( 'rest_api_init', $this, 'register_rest_routes' );
	}

	/**
	 * Register the preview upload route.
	 *
	 * @hook rest_api_init
	 */
	public function register_rest_routes(): void {
		register_rest_route(
			self::REST_NAMESPACE,
			'/chart-templates/(?P<id>\d+)/preview',
			array(
				array(
					'methods'             => WP_REST_Server::CREATABLE,
					'callback'            => array( $this, 'store_preview' ),
					'permission_callback' => array( $this, 'can_upload_preview' ),
					'args'                => array(
						'id' => array(
							'required'          => true,
							'sanitize_callback' => 'absint',
						),
					),
				),
			)
		);
	}

	/**
	 * Whether the current user may replace this template's preview.
	 *
	 * @param WP_REST_Request $request Request object.
	 * @return bool|WP_Error
	 */
	public function can_upload_preview( WP_REST_Request $request ) {
		$template = get_post( (int) $request->get_param( 'id' ) );
		if ( ! $template instanceof WP_Post || Chart_Template_Post_Type::POST_TYPE !== $template->post_type ) {
			return new WP_Error( 'prc_chart_template_not_found', __( 'Chart template not found.', 'prc-chart-builder' ), array( 'status' => 404 ) );
		}

		return current_user_can( 'edit_post', $template->ID );
	}

	/**
	 * REST callback: save the request body as the template's preview.
	 *
	 * @param WP_REST_Request $request Request object.
	 * @return WP_REST_Response|WP_Error
	 */
	public function store_preview( WP_REST_Request $request ) {
		$template_id = (int) $request->get_param( 'id' );
		$png_binary  = (string) $request->get_body();

		if ( ! str_starts_with( $png_binary, self::PNG_SIGNATURE ) ) {
			return new WP_Error( 'prc_chart_template_preview_not_png', __( 'The preview must be a PNG image.', 'prc-chart-builder' ), array( 'status' => 400 ) );
		}

		if ( strlen( $png_binary ) > self::MAX_BYTES ) {
			return new WP_Error( 'prc_chart_template_preview_too_large', __( 'The preview image is too large.', 'prc-chart-builder' ), array( 'status' => 413 ) );
		}

		$attachment_id = $this->sideload( $template_id, $png_binary );
		if ( is_wp_error( $attachment_id ) ) {
			return $attachment_id;
		}

		$previous_id = (int) get_post_thumbnail_id( $template_id );
		set_post_thumbnail( $template_id, $attachment_id );
		PNG_Export::release_replaced_preview( $template_id, $previous_id, $attachment_id );

		return new WP_REST_Response(
			array(
				'attachmentId' => $attachment_id,
				'previewUrl'   => (string) wp_get_attachment_url( $attachment_id ),
			)
		);
	}

	/**
	 * Add the PNG to the media library, hidden from the library UI.
	 *
	 * @param int    $template_id Template ID.
	 * @param string $png_binary  Raw PNG bytes.
	 * @return int|WP_Error Attachment ID.
	 */
	private function sideload( int $template_id, string $png_binary ) {
		if ( ! function_exists( 'media_handle_sideload' ) ) {
			require_once ABSPATH . 'wp-admin/includes/file.php';
			require_once ABSPATH . 'wp-admin/includes/media.php';
			require_once ABSPATH . 'wp-admin/includes/image.php';
		}

		$tmp_file = wp_tempnam( "chart-template-{$template_id}.png" );
		// phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_file_put_contents, WordPressVIPMinimum.Functions.RestrictedFunctions.file_ops_file_put_contents -- wp_tempnam() file in /tmp.
		file_put_contents( $tmp_file, $png_binary );

		$stem          = sanitize_title( (string) get_the_title( $template_id ) );
		$attachment_id = media_handle_sideload(
			array(
				'name'     => sprintf( '%s-%d-%d.png', '' !== $stem ? $stem : 'chart-template', $template_id, time() ),
				'tmp_name' => $tmp_file,
				'type'     => 'image/png',
				'error'    => 0,
				'size'     => filesize( $tmp_file ),
			),
			$template_id
		);

		@unlink( $tmp_file ); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged, WordPressVIPMinimum.Functions.RestrictedFunctions.file_ops_unlink -- wp_tempnam() file in /tmp.

		if ( is_wp_error( $attachment_id ) ) {
			return $attachment_id;
		}

		wp_set_object_terms( $attachment_id, 'hidden', '_media_visibility' );
		update_post_meta( $attachment_id, PNG_Export::ATTACHMENT_PROVIDER_META_KEY, self::PROVIDER );

		return (int) $attachment_id;
	}
}

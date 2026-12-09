<?php
/**
 * Cached REST endpoint for the chart template library shown in Wizard Step 1.
 *
 * @package PRC\Platform\Chart_Builder
 */

declare(strict_types=1);

namespace PRC\Platform\Chart_Builder;

use WP_Post;
use WP_REST_Request;
use WP_REST_Response;

/**
 * Serves a lightweight index of published chart templates.
 */
class Chart_Templates_Endpoint {

	/**
	 * Transient key for the cached index.
	 *
	 * @var string
	 */
	public const TRANSIENT_KEY = 'prc_chart_builder_template_index_v2';

	/**
	 * Fully-qualified REST route for documentation and tests.
	 *
	 * @var string
	 */
	public const REST_ROUTE = '/prc-chart-builder/v1/chart-templates';

	/**
	 * REST namespace.
	 *
	 * @var string
	 */
	private const REST_NAMESPACE = 'prc-chart-builder/v1';

	/**
	 * REST route path without the namespace.
	 *
	 * @var string
	 */
	private const REST_ROUTE_PATH = '/chart-templates';

	/**
	 * Taxonomy that groups templates by research area.
	 *
	 * @var string
	 */
	private const RESEARCH_TAXONOMY = 'research-teams';

	/**
	 * Taxonomies whose changes alter the index.
	 *
	 * @var string[]
	 */
	private const WATCHED_TAXONOMIES = array( 'chart_type', self::RESEARCH_TAXONOMY );

	/**
	 * Hard cap on indexed templates.
	 *
	 * @var int
	 */
	private const MAX_TEMPLATES = 500;

	/**
	 * Page size used when loading every published template for sorting.
	 *
	 * @var int
	 */
	private const FETCH_BATCH_SIZE = 200;

	/**
	 * Hook the endpoint and cache invalidation.
	 *
	 * @param mixed $loader Loader object.
	 */
	public function __construct( $loader ) {
		$loader->add_action( 'rest_api_init', $this, 'register_rest_routes' );
		$loader->add_action( 'save_post_' . Chart_Template_Post_Type::POST_TYPE, $this, 'invalidate_cache', 10, 0 );
		$loader->add_action( 'deleted_post', $this, 'maybe_invalidate_on_delete', 10, 2 );
		$loader->add_action( 'set_object_terms', $this, 'maybe_invalidate_on_terms', 10, 4 );
		$loader->add_action( 'edited_term', $this, 'maybe_invalidate_on_term_change', 10, 3 );
		$loader->add_action( 'delete_term', $this, 'maybe_invalidate_on_term_change', 10, 3 );
		$loader->add_action( 'added_post_meta', $this, 'maybe_invalidate_on_thumbnail', 10, 3 );
		$loader->add_action( 'updated_post_meta', $this, 'maybe_invalidate_on_thumbnail', 10, 3 );
		$loader->add_action( 'deleted_post_meta', $this, 'maybe_invalidate_on_thumbnail', 10, 3 );
	}

	/**
	 * Register the chart-templates REST route.
	 *
	 * @hook rest_api_init
	 */
	public function register_rest_routes(): void {
		register_rest_route(
			self::REST_NAMESPACE,
			self::REST_ROUTE_PATH,
			array(
				array(
					'methods'             => 'GET',
					'callback'            => array( $this, 'get_template_index' ),
					'permission_callback' => array( $this, 'can_read_templates' ),
				),
			)
		);
	}

	/**
	 * Whether the current user may read the template index.
	 *
	 * Authors apply templates in Step 1. Only managers edit them.
	 */
	public function can_read_templates(): bool {
		return current_user_can( 'edit_posts' );
	}

	/**
	 * REST callback: return the cached template index.
	 *
	 * @param WP_REST_Request $request Request object.
	 * @return WP_REST_Response
	 */
	public function get_template_index( WP_REST_Request $request ): WP_REST_Response {
		unset( $request );
		$cached = get_transient( self::TRANSIENT_KEY );
		if ( is_array( $cached ) && isset( $cached['templates'], $cached['counts'], $cached['researchAreas'], $cached['version'] ) ) {
			return new WP_REST_Response( $cached, 200 );
		}

		$payload = $this->build_index();
		set_transient( self::TRANSIENT_KEY, $payload, DAY_IN_SECONDS );

		return new WP_REST_Response( $payload, 200 );
	}

	/**
	 * Build the index from published chart_template posts.
	 *
	 * @return array{templates: array<int, array<string, mixed>>, counts: array<string, int>, researchAreas: array<int, array{slug: string, name: string}>, version: string}
	 */
	public function build_index(): array {
		$posts = $this->fetch_published_templates();
		usort(
			$posts,
			static fn( WP_Post $a, WP_Post $b ) => self::compare_sort_keys(
				(int) $a->menu_order,
				get_the_title( $a ),
				(int) $b->menu_order,
				get_the_title( $b )
			)
		);
		$posts = array_slice( $posts, 0, self::MAX_TEMPLATES );
		if ( empty( $posts ) ) {
			return array(
				'templates'     => array(),
				'counts'        => array(),
				'researchAreas' => array(),
				'version'       => md5( 'empty' ),
			);
		}

		update_object_term_cache( wp_list_pluck( $posts, 'ID' ), Chart_Template_Post_Type::POST_TYPE );

		$templates      = array();
		$counts         = array();
		$research_areas = array();

		foreach ( $posts as $post ) {
			$type_slug = $this->resolve_type_slug( $post );
			if ( '' === $type_slug ) {
				continue;
			}

			$areas = $this->resolve_research_areas( $post );
			foreach ( $areas as $area ) {
				$research_areas[ $area['slug'] ] = $area;
			}

			$counts[ $type_slug ] = ( $counts[ $type_slug ] ?? 0 ) + 1;
			$previews             = $this->resolve_preview_urls( $post->ID );

			$templates[] = array(
				'id'             => (int) $post->ID,
				'title'          => get_the_title( $post ),
				'excerpt'        => (string) $post->post_excerpt,
				'typeSlug'       => $type_slug,
				'researchAreas'  => $areas,
				'previewUrl'     => $previews['thumbnail'],
				'previewFullUrl' => $previews['full'],
				'menuOrder'      => (int) $post->menu_order,
				'content'        => (string) $post->post_content,
			);
		}

		usort( $research_areas, static fn( array $a, array $b ) => strnatcasecmp( $a['name'], $b['name'] ) );

		return array(
			'templates'     => $templates,
			'counts'        => $counts,
			'researchAreas' => $research_areas,
			'version'       => $this->compute_version( $templates ),
		);
	}

	/**
	 * Load every published template so the sort sees the whole library before the cap applies.
	 *
	 * @return WP_Post[]
	 */
	private function fetch_published_templates(): array {
		$posts = array();
		$paged = 1;
		$batch = self::FETCH_BATCH_SIZE;

		while ( self::FETCH_BATCH_SIZE === $batch ) {
			$query = new \WP_Query(
				array(
					'post_type'      => Chart_Template_Post_Type::POST_TYPE,
					'post_status'    => 'publish',
					'posts_per_page' => self::FETCH_BATCH_SIZE,
					'paged'          => $paged,
					'orderby'        => 'ID',
					'order'          => 'ASC',
					'no_found_rows'  => true,
				)
			);

			$batch = count( $query->posts );
			foreach ( $query->posts as $post ) {
				if ( $post instanceof WP_Post ) {
					$posts[] = $post;
				}
			}
			++$paged;
		}

		return $posts;
	}

	/**
	 * Compare two templates for wizard display order.
	 *
	 * Positive menu_order sorts first ascending (1, 2, 3…), then 0/unset,
	 * then negative menu_order descending (-1, -2, -5…), with title as tiebreak.
	 *
	 * @param int    $order_a Menu order of the first template.
	 * @param string $title_a Title of the first template.
	 * @param int    $order_b Menu order of the second template.
	 * @param string $title_b Title of the second template.
	 * @return int
	 */
	public static function compare_sort_keys( int $order_a, string $title_a, int $order_b, string $title_b ): int {
		$bucket_a = $order_a > 0 ? 0 : ( 0 === $order_a ? 1 : 2 );
		$bucket_b = $order_b > 0 ? 0 : ( 0 === $order_b ? 1 : 2 );

		if ( $bucket_a !== $bucket_b ) {
			return $bucket_a <=> $bucket_b;
		}

		if ( $order_a !== $order_b ) {
			return 0 === $bucket_a ? $order_a <=> $order_b : $order_b <=> $order_a;
		}

		return strnatcasecmp( $title_a, $title_b );
	}

	/**
	 * Resolve the chart type slug from the chart_type term, then the content.
	 *
	 * @param WP_Post $post Template post.
	 * @return string Empty string when the template has no recognizable type.
	 */
	private function resolve_type_slug( WP_Post $post ): string {
		$terms = get_the_terms( $post, Content_Type::$chart_type_taxonomy );
		if ( is_array( $terms ) && ! empty( $terms ) ) {
			return (string) reset( $terms )->slug;
		}

		return (string) Content_Type::extract_chart_type_from_content( $post->post_content );
	}

	/**
	 * Resolve research areas for a template.
	 *
	 * @param WP_Post $post Template post.
	 * @return array<int, array{slug: string, name: string}>
	 */
	private function resolve_research_areas( WP_Post $post ): array {
		$terms = get_the_terms( $post, self::RESEARCH_TAXONOMY );
		if ( ! is_array( $terms ) ) {
			return array();
		}

		$areas = array();
		foreach ( $terms as $term ) {
			$areas[] = array(
				'slug' => (string) $term->slug,
				'name' => (string) $term->name,
			);
		}

		return $areas;
	}

	/**
	 * Resolve preview URLs from the captured thumbnail only. The picker draws
	 * cards at about twice their CSS width, so the card image uses `large`.
	 *
	 * Templates skip the Chart_Static_Images io fallbacks because copied io
	 * URLs would show another chart's image.
	 *
	 * @param int $post_id Template ID.
	 * @return array{thumbnail: string, full: string}
	 */
	private function resolve_preview_urls( int $post_id ): array {
		$thumbnail_id = (int) get_post_thumbnail_id( $post_id );
		if ( ! $thumbnail_id ) {
			return array(
				'thumbnail' => '',
				'full'      => '',
			);
		}

		$full      = (string) wp_get_attachment_url( $thumbnail_id );
		$thumbnail = wp_get_attachment_image_url( $thumbnail_id, 'large' );

		return array(
			'thumbnail' => $thumbnail ? (string) $thumbnail : $full,
			'full'      => $full,
		);
	}

	/**
	 * Compute a version hash from every field that reaches the client.
	 *
	 * The preview PNG lands after the save, so the preview URL belongs in the hash.
	 *
	 * @param array<int, array<string, mixed>> $templates Template rows.
	 * @return string
	 */
	private function compute_version( array $templates ): string {
		$parts = array();
		foreach ( $templates as $template ) {
			$parts[] = implode(
				':',
				array(
					$template['id'],
					(string) get_post_modified_time( 'U', true, $template['id'] ),
					$template['menuOrder'],
					$template['typeSlug'],
					implode( ',', wp_list_pluck( $template['researchAreas'], 'slug' ) ),
					$template['previewFullUrl'],
				)
			);
		}

		return md5( implode( '|', $parts ) );
	}

	/**
	 * Invalidate the cached index.
	 *
	 * @hook save_post_chart_template
	 */
	public function invalidate_cache(): void {
		delete_transient( self::TRANSIENT_KEY );
	}

	/**
	 * Invalidate when a template is deleted.
	 *
	 * @hook deleted_post
	 *
	 * @param int     $post_id Post ID.
	 * @param WP_Post $post    Post object.
	 */
	public function maybe_invalidate_on_delete( int $post_id, $post ): void {
		unset( $post_id );
		if ( $post instanceof WP_Post && Chart_Template_Post_Type::POST_TYPE === $post->post_type ) {
			$this->invalidate_cache();
		}
	}

	/**
	 * Invalidate when a template's terms change.
	 *
	 * @hook set_object_terms
	 *
	 * @param int    $object_id Object ID.
	 * @param array  $terms     Terms.
	 * @param array  $tt_ids    Term taxonomy IDs.
	 * @param string $taxonomy  Taxonomy slug.
	 */
	public function maybe_invalidate_on_terms( int $object_id, $terms, $tt_ids, string $taxonomy ): void {
		unset( $terms, $tt_ids );
		if ( in_array( $taxonomy, self::WATCHED_TAXONOMIES, true ) && Chart_Template_Post_Type::POST_TYPE === get_post_type( $object_id ) ) {
			$this->invalidate_cache();
		}
	}

	/**
	 * Invalidate when a watched term is renamed or deleted.
	 *
	 * @hook edited_term
	 * @hook delete_term
	 *
	 * @param int    $term_id  Term ID.
	 * @param int    $tt_id    Term taxonomy ID.
	 * @param string $taxonomy Taxonomy slug.
	 */
	public function maybe_invalidate_on_term_change( int $term_id, int $tt_id, string $taxonomy ): void {
		unset( $term_id, $tt_id );
		if ( in_array( $taxonomy, self::WATCHED_TAXONOMIES, true ) ) {
			$this->invalidate_cache();
		}
	}

	/**
	 * Invalidate when the captured preview image changes.
	 *
	 * @hook added_post_meta
	 * @hook updated_post_meta
	 * @hook deleted_post_meta
	 *
	 * @param mixed  $meta_ids Meta IDs.
	 * @param int    $post_id  Post ID.
	 * @param string $meta_key Meta key.
	 */
	public function maybe_invalidate_on_thumbnail( $meta_ids, int $post_id, string $meta_key ): void {
		unset( $meta_ids );
		if ( '_thumbnail_id' === $meta_key && Chart_Template_Post_Type::POST_TYPE === get_post_type( $post_id ) ) {
			$this->invalidate_cache();
		}
	}
}

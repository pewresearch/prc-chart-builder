<?php
/**
 * Migrate chart patterns (wp_block) into chart templates (chart_template).
 *
 * The WP-CLI command owns batching. This class owns the per-pattern rules so
 * they can be tested without WP-CLI.
 *
 * @package PRC\Platform\Chart_Builder
 */

declare(strict_types=1);

namespace PRC\Platform\Chart_Builder;

use WP_Post;

/**
 * Per-pattern migrate, verify, and retire rules.
 */
class Chart_Template_Migrator {

	/**
	 * Source post type.
	 */
	public const PATTERN_POST_TYPE = 'wp_block';

	/**
	 * Source taxonomy.
	 */
	public const PATTERN_TAXONOMY = 'wp_pattern_category';

	/**
	 * Prefix of the per-type pattern categories.
	 */
	public const CATEGORY_PREFIX = 'prc-chart-builder-';

	/**
	 * Slug of the parent pattern category.
	 */
	public const PARENT_CATEGORY = 'prc-chart-builder';

	/**
	 * Pattern meta that points to the template.
	 */
	public const META_TARGET = '_migrated_to_chart_template_id';

	/**
	 * Controller block name.
	 */
	private const CONTROLLER_BLOCK = 'prc-chart-builder/controller';

	/**
	 * Template statuses that count as a live target.
	 *
	 * @var string[]
	 */
	private const LIVE_TEMPLATE_STATUSES = array( 'publish', 'draft', 'pending', 'private', 'future' );

	/**
	 * Pattern status to template status.
	 *
	 * @var array<string, string>
	 */
	private const STATUS_MAP = array(
		'publish' => 'publish',
		'private' => 'publish',
		'draft'   => 'draft',
	);

	/**
	 * Term IDs of the chart pattern categories.
	 *
	 * @return int[]
	 */
	public function get_pattern_term_ids(): array {
		$terms = get_terms(
			array(
				'taxonomy'   => self::PATTERN_TAXONOMY,
				'hide_empty' => false,
				'number'     => 200,
			)
		);
		if ( is_wp_error( $terms ) ) {
			return array();
		}

		$ids = array();
		foreach ( $terms as $term ) {
			if ( self::PARENT_CATEGORY === $term->slug || str_starts_with( (string) $term->slug, self::CATEGORY_PREFIX ) ) {
				$ids[] = (int) $term->term_id;
			}
		}

		return $ids;
	}

	/**
	 * Migrate one pattern.
	 *
	 * @param WP_Post $pattern Source pattern.
	 * @param bool    $dry_run When true, report without writing.
	 * @return array{status: string, template_id: int, message: string}
	 */
	public function migrate( WP_Post $pattern, bool $dry_run = true ): array {
		$existing_id = $this->find_existing_template( $pattern->ID );
		if ( $existing_id ) {
			if ( ! $dry_run && (int) get_post_meta( $pattern->ID, self::META_TARGET, true ) !== $existing_id ) {
				update_post_meta( $pattern->ID, self::META_TARGET, $existing_id );
			}
			return $this->result( 'already-migrated', $existing_id, 'Template already exists.' );
		}

		$type_slug = $this->resolve_type_slug( $pattern );
		if ( '' === $type_slug ) {
			return $this->result( 'skipped', 0, 'Could not determine the chart type.' );
		}

		$content = $this->build_content( $pattern->post_content, $type_slug );
		if ( null === $content ) {
			return $this->result( 'skipped', 0, 'No Controller block found.' );
		}

		if ( $dry_run ) {
			return $this->result( 'would-create', 0, sprintf( 'Would create a %s template.', $type_slug ) );
		}

		$template_id = wp_insert_post(
			wp_slash(
				array(
					'post_type'     => Chart_Template_Post_Type::POST_TYPE,
					'post_status'   => self::STATUS_MAP[ $pattern->post_status ] ?? 'draft',
					'post_title'    => $pattern->post_title,
					'post_name'     => $pattern->post_name,
					'post_excerpt'  => $pattern->post_excerpt,
					'post_content'  => $content,
					'post_author'   => (int) $pattern->post_author,
					'post_date'     => $pattern->post_date,
					'post_date_gmt' => $pattern->post_date_gmt,
				)
			),
			true
		);

		if ( is_wp_error( $template_id ) ) {
			return $this->result( 'failed', 0, $template_id->get_error_message() );
		}

		if ( ! term_exists( $type_slug, Content_Type::$chart_type_taxonomy ) ) {
			$label = Content_Type::$known_chart_types[ $type_slug ] ?? ucfirst( str_replace( '-', ' ', $type_slug ) );
			wp_insert_term( $label, Content_Type::$chart_type_taxonomy, array( 'slug' => $type_slug ) );
		}
		wp_set_object_terms( $template_id, $type_slug, Content_Type::$chart_type_taxonomy );

		update_post_meta( $template_id, Chart_Template_Post_Type::META_MIGRATED_FROM_PATTERN_ID, $pattern->ID );
		update_post_meta( $pattern->ID, self::META_TARGET, $template_id );

		return $this->result( 'created', (int) $template_id, sprintf( 'Created %s template.', $type_slug ) );
	}

	/**
	 * Verify one pattern against its template.
	 *
	 * @param WP_Post $pattern Source pattern.
	 * @return array{status: string, template_id: int, pending_png: bool, message: string}
	 */
	public function verify( WP_Post $pattern ): array {
		$template_id = $this->find_existing_template( $pattern->ID );
		if ( ! $template_id ) {
			return $this->verify_result( 'missing_target', 0, false, 'No template found.' );
		}

		$template    = get_post( $template_id );
		$pending_png = 'publish' === $template->post_status && ! wp_get_attachment_url( (int) get_post_thumbnail_id( $template_id ) );

		if ( $template->post_title !== $pattern->post_title ) {
			return $this->verify_result( 'title_mismatch', $template_id, $pending_png, 'Template title differs from the pattern.' );
		}

		if ( ! str_contains( $template->post_content, self::CONTROLLER_BLOCK ) ) {
			return $this->verify_result( 'empty_content', $template_id, $pending_png, 'Template has no Controller block.' );
		}

		$expected = $this->resolve_type_slug( $pattern );
		$actual   = wp_get_object_terms( $template_id, Content_Type::$chart_type_taxonomy, array( 'fields' => 'slugs' ) );
		if ( is_wp_error( $actual ) || ! in_array( $expected, $actual, true ) ) {
			return $this->verify_result( 'type_mismatch', $template_id, $pending_png, sprintf( 'Expected chart type %s.', $expected ) );
		}

		return $this->verify_result( 'ok', $template_id, $pending_png, 'Verified.' );
	}

	/**
	 * Trash one migrated pattern when it is safe to do so.
	 *
	 * @param WP_Post $pattern Source pattern.
	 * @param bool    $dry_run When true, report without writing.
	 * @return array{status: string, template_id: int, message: string, referencing_ids: int[]}
	 */
	public function retire( WP_Post $pattern, bool $dry_run = true ): array {
		$template_id = $this->find_existing_template( $pattern->ID );
		if ( ! $template_id ) {
			return $this->retire_result( 'skipped-not-migrated', 0, 'No migrated template. Run migrate first.' );
		}

		if ( 'trash' === $pattern->post_status ) {
			return $this->retire_result( 'already-trashed', $template_id, 'Pattern is already in the trash.' );
		}

		if ( 'unsynced' !== get_post_meta( $pattern->ID, 'wp_pattern_sync_status', true ) ) {
			$referencing = $this->find_referencing_post_ids( $pattern->ID );
			if ( ! empty( $referencing ) ) {
				return $this->retire_result( 'skipped-referenced', $template_id, 'Synced pattern is still used by other posts.', $referencing );
			}
		}

		if ( $dry_run ) {
			return $this->retire_result( 'would-trash', $template_id, 'Would move the pattern to the trash.' );
		}

		wp_trash_post( $pattern->ID );

		return $this->retire_result( 'trashed', $template_id, 'Moved the pattern to the trash.' );
	}

	/**
	 * Resolve the chart type slug for a pattern.
	 *
	 * The per-type category wins when it names a known chart type. The content
	 * is the fallback for patterns tagged only with the parent category.
	 *
	 * @param WP_Post $pattern Source pattern.
	 * @return string Empty string when unknown.
	 */
	public function resolve_type_slug( WP_Post $pattern ): string {
		$slugs = wp_get_object_terms( $pattern->ID, self::PATTERN_TAXONOMY, array( 'fields' => 'slugs' ) );
		if ( ! is_wp_error( $slugs ) ) {
			foreach ( $slugs as $slug ) {
				if ( ! str_starts_with( (string) $slug, self::CATEGORY_PREFIX ) ) {
					continue;
				}
				$candidate = substr( (string) $slug, strlen( self::CATEGORY_PREFIX ) );
				if ( isset( Content_Type::$known_chart_types[ $candidate ] ) ) {
					return $candidate;
				}
			}
		}

		return (string) Content_Type::extract_chart_type_from_content( $pattern->post_content );
	}

	/**
	 * Rewrite pattern content for a template.
	 *
	 * Stamps the chart type on the Controller, locks it, and strips origin IDs.
	 *
	 * @param string $content   Pattern content.
	 * @param string $type_slug Chart type slug.
	 * @return string|null Serialized content, or null when there is no Controller.
	 */
	public function build_content( string $content, string $type_slug ): ?string {
		if ( ! str_contains( $content, self::CONTROLLER_BLOCK ) ) {
			return null;
		}

		$found  = false;
		$blocks = $this->rewrite_blocks( parse_blocks( $content ), $type_slug, $found );

		return $found ? serialize_blocks( $blocks ) : null;
	}

	/**
	 * Walk blocks, stamping Controllers and stripping origin IDs.
	 *
	 * @param array  $blocks    Parsed blocks.
	 * @param string $type_slug Chart type slug.
	 * @param bool   $found     Set to true when a Controller is found.
	 * @return array
	 */
	private function rewrite_blocks( array $blocks, string $type_slug, bool &$found ): array {
		foreach ( $blocks as $index => $block ) {
			$block['attrs'] = $this->strip_export_outputs( $this->strip_origin_ids( (array) $block['attrs'] ) );

			if ( self::CONTROLLER_BLOCK === $block['blockName'] ) {
				$found = true;
				if ( empty( $block['attrs']['chartType'] ) ) {
					$block['attrs']['chartType'] = $type_slug;
				}
				$block['attrs']['lock'] = array(
					'move'   => true,
					'remove' => true,
				);
			}

			if ( ! empty( $block['innerBlocks'] ) ) {
				$block['innerBlocks'] = $this->rewrite_blocks( $block['innerBlocks'], $type_slug, $found );
			}

			$blocks[ $index ] = $block;
		}

		return $blocks;
	}

	/**
	 * Remove PNG, SVG, and static image outputs from the io attribute.
	 *
	 * The server rebuilds them for each template. A copy would point at the
	 * source pattern's files.
	 *
	 * @param array $attrs Block attributes.
	 * @return array
	 */
	private function strip_export_outputs( array $attrs ): array {
		if ( ! isset( $attrs['io'] ) || ! is_array( $attrs['io'] ) ) {
			return $attrs;
		}

		$attrs['io'] = array_diff_key( $attrs['io'], array_flip( PNG_Export::IO_HASH_EXCLUDED_KEYS ) );
		if ( empty( $attrs['io'] ) ) {
			unset( $attrs['io'] );
		}

		return $attrs;
	}

	/**
	 * Remove idOriginPostId at any depth.
	 *
	 * @param array $attrs Block attributes.
	 * @return array
	 */
	private function strip_origin_ids( array $attrs ): array {
		unset( $attrs['idOriginPostId'] );
		foreach ( $attrs as $key => $value ) {
			if ( is_array( $value ) ) {
				$attrs[ $key ] = $this->strip_origin_ids( $value );
			}
		}

		return $attrs;
	}

	/**
	 * Find a live template for a pattern, from either side of the link.
	 *
	 * @param int $pattern_id Pattern ID.
	 * @return int Template ID, or 0.
	 */
	public function find_existing_template( int $pattern_id ): int {
		$target_id = (int) get_post_meta( $pattern_id, self::META_TARGET, true );
		if ( $target_id ) {
			$target = get_post( $target_id );
			if ( $target instanceof WP_Post && Chart_Template_Post_Type::POST_TYPE === $target->post_type && in_array( $target->post_status, self::LIVE_TEMPLATE_STATUSES, true ) ) {
				return $target_id;
			}
		}

		$ids = get_posts(
			array(
				'post_type'      => Chart_Template_Post_Type::POST_TYPE,
				'post_status'    => self::LIVE_TEMPLATE_STATUSES,
				'meta_key'       => Chart_Template_Post_Type::META_MIGRATED_FROM_PATTERN_ID, // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key -- one bounded lookup per pattern in a CLI run.
				'meta_value'     => $pattern_id, // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_value -- one bounded lookup per pattern in a CLI run.
				'fields'         => 'ids',
				'posts_per_page' => 1,
				'orderby'        => 'ID',
				'order'          => 'ASC',
				'no_found_rows'  => true,
			)
		);

		return empty( $ids ) ? 0 : (int) $ids[0];
	}

	/**
	 * IDs of charts that still embed a core pattern block.
	 *
	 * Removing core/block from the chart block allowlist is safe only when
	 * this list is empty.
	 *
	 * @param int $limit Most IDs to return.
	 * @return int[]
	 */
	public function find_charts_embedding_patterns( int $limit = 50 ): array {
		global $wpdb;

		$like = '%' . $wpdb->esc_like( '<!-- wp:block ' ) . '%';
		$ids  = $wpdb->get_col( // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching -- one lookup per verify run in a CLI context.
			$wpdb->prepare(
				"SELECT ID FROM {$wpdb->posts} WHERE post_type = %s AND post_status NOT IN ('trash', 'auto-draft') AND post_content LIKE %s ORDER BY ID ASC LIMIT %d", // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared -- table name only.
				Content_Type::$post_type,
				$like,
				max( 1, $limit )
			)
		);

		return array_map( 'intval', (array) $ids );
	}

	/**
	 * IDs of posts that embed a synced pattern.
	 *
	 * @param int $pattern_id Pattern ID.
	 * @return int[]
	 */
	private function find_referencing_post_ids( int $pattern_id ): array {
		global $wpdb;

		$exact = '%' . $wpdb->esc_like( 'wp:block {"ref":' . $pattern_id . '}' ) . '%';
		$more  = '%' . $wpdb->esc_like( 'wp:block {"ref":' . $pattern_id . ',' ) . '%';
		$ids   = $wpdb->get_col( // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching -- one lookup per synced pattern in a CLI run.
			$wpdb->prepare(
				"SELECT ID FROM {$wpdb->posts} WHERE ID != %d AND post_type NOT IN ('revision', 'auto-draft') AND post_status NOT IN ('trash', 'auto-draft') AND (post_content LIKE %s OR post_content LIKE %s) ORDER BY ID ASC LIMIT 50", // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared -- table name only.
				$pattern_id,
				$exact,
				$more
			)
		);

		return array_map( 'intval', (array) $ids );
	}

	/**
	 * Build a migrate result.
	 *
	 * @param string $status      Status code.
	 * @param int    $template_id Template ID.
	 * @param string $message     Message.
	 * @return array{status: string, template_id: int, message: string}
	 */
	private function result( string $status, int $template_id, string $message ): array {
		return array(
			'status'      => $status,
			'template_id' => $template_id,
			'message'     => $message,
		);
	}

	/**
	 * Build a verify result.
	 *
	 * @param string $status      Status code.
	 * @param int    $template_id Template ID.
	 * @param bool   $pending_png Whether the preview is missing.
	 * @param string $message     Message.
	 * @return array{status: string, template_id: int, pending_png: bool, message: string}
	 */
	private function verify_result( string $status, int $template_id, bool $pending_png, string $message ): array {
		return array(
			'status'      => $status,
			'template_id' => $template_id,
			'pending_png' => $pending_png,
			'message'     => $message,
		);
	}

	/**
	 * Build a retire result.
	 *
	 * @param string $status          Status code.
	 * @param int    $template_id     Template ID.
	 * @param string $message         Message.
	 * @param int[]  $referencing_ids Posts that still use the pattern.
	 * @return array{status: string, template_id: int, message: string, referencing_ids: int[]}
	 */
	private function retire_result( string $status, int $template_id, string $message, array $referencing_ids = array() ): array {
		return array(
			'status'          => $status,
			'template_id'     => $template_id,
			'message'         => $message,
			'referencing_ids' => $referencing_ids,
		);
	}
}

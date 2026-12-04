<?php
/**
 * WP-CLI commands that move chart patterns into chart templates.
 *
 * Follows the VIP at-scale rules: bulk guards on writes, bounded batches,
 * memory cleanup and a pause between batches, dry run by default, and an ID
 * cursor so an interrupted run can restart.
 *
 * @package PRC\Platform\Chart_Builder
 */

declare(strict_types=1);

namespace PRC\Platform\Chart_Builder;

// Bail outside VIP infrastructure (wp-env, Playground): the parent class is unavailable.
if ( ! class_exists( 'WPCOM_VIP_CLI_Command' ) ) {
	return;
}

/**
 * Manage chart templates.
 */
class Chart_Templates_CLI extends \WPCOM_VIP_CLI_Command {

	/**
	 * Largest batch the commands accept.
	 */
	private const MAX_BATCH_SIZE = 100;

	/**
	 * Seconds to pause after a full batch.
	 */
	private const PAUSE_SECONDS = 2;

	/**
	 * Pattern statuses the commands read.
	 *
	 * @var string[]
	 */
	private const PATTERN_STATUSES = array( 'publish', 'draft', 'private' );

	/**
	 * Per-pattern rules.
	 *
	 * @var Chart_Template_Migrator|null
	 */
	private $migrator = null;

	/**
	 * Copy chart patterns into chart templates.
	 *
	 * Templates keep the pattern title, excerpt, author, and dates. The chart
	 * type comes from the pattern category. Run again any time: patterns that
	 * already have a template are skipped.
	 *
	 * ## OPTIONS
	 *
	 * [--dry-run=<bool>]
	 * : Report only. Defaults to true. Pass --dry-run=false to write.
	 *
	 * [--batch-size=<n>]
	 * : Patterns per batch. Maximum 100. Default 50.
	 *
	 * [--start-id=<id>]
	 * : Resume after this pattern ID.
	 *
	 * ## EXAMPLES
	 *
	 *     wp prc chart-templates migrate
	 *     wp prc chart-templates migrate --dry-run=false
	 *     wp prc chart-templates migrate --dry-run=false --start-id=1234
	 *
	 * @when after_wp_load
	 *
	 * @param array $args       Positional arguments.
	 * @param array $assoc_args Associative arguments.
	 */
	public function migrate( $args, $assoc_args ): void {
		unset( $args );
		$dry_run  = self::parse_bool( $assoc_args, 'dry-run', true );
		$counts   = array(
			'created'          => 0,
			'would-create'     => 0,
			'already-migrated' => 0,
			'skipped'          => 0,
			'failed'           => 0,
		);
		$migrator = $this->get_migrator();

		\WP_CLI::log( $dry_run ? 'Dry run: no changes will be written.' : 'Live run.' );

		$this->each_pattern(
			$assoc_args,
			! $dry_run,
			function ( \WP_Post $pattern ) use ( $migrator, $dry_run, &$counts ): void {
				$result = $migrator->migrate( $pattern, $dry_run );
				++$counts[ $result['status'] ];
				$line = sprintf( '#%d "%s": %s', $pattern->ID, $pattern->post_title, $result['message'] );
				if ( in_array( $result['status'], array( 'skipped', 'failed' ), true ) ) {
					\WP_CLI::warning( $line );
					return;
				}
				\WP_CLI::log( $line );
			}
		);

		\WP_CLI::success( $this->format_counts( $counts ) );
	}

	/**
	 * Check that every chart pattern has a matching template.
	 *
	 * Read only. Also lists charts that still embed a core pattern. With
	 * --strict, the command fails when any pattern lacks a verified template.
	 * A template without a preview image is not a failure. The browser captures
	 * the preview when someone opens the template in Step 4.
	 *
	 * ## OPTIONS
	 *
	 * [--batch-size=<n>]
	 * : Patterns per batch. Maximum 100. Default 50.
	 *
	 * [--strict]
	 * : Fail when any pattern is unverified.
	 *
	 * @when after_wp_load
	 *
	 * @param array $args       Positional arguments.
	 * @param array $assoc_args Associative arguments.
	 */
	public function verify( $args, $assoc_args ): void {
		unset( $args );
		$counts   = array(
			'total_source'   => 0,
			'verified_ok'    => 0,
			'missing_target' => 0,
			'type_mismatch'  => 0,
			'title_mismatch' => 0,
			'empty_content'  => 0,
			'pending_png'    => 0,
		);
		$migrator = $this->get_migrator();

		$this->each_pattern(
			$assoc_args,
			false,
			function ( \WP_Post $pattern ) use ( $migrator, &$counts ): void {
				$result = $migrator->verify( $pattern );
				++$counts['total_source'];
				if ( 'ok' === $result['status'] ) {
					++$counts['verified_ok'];
				} else {
					++$counts[ $result['status'] ];
					\WP_CLI::warning( sprintf( '#%d "%s": %s', $pattern->ID, $pattern->post_title, $result['message'] ) );
				}
				if ( $result['pending_png'] ) {
					++$counts['pending_png'];
				}
			}
		);

		foreach ( $counts as $label => $count ) {
			\WP_CLI::log( sprintf( '%s: %d', $label, $count ) );
		}

		$embedding_chart_ids = $migrator->find_charts_embedding_patterns();
		\WP_CLI::log( sprintf( 'charts_embedding_patterns: %d', count( $embedding_chart_ids ) ) );
		if ( ! empty( $embedding_chart_ids ) ) {
			\WP_CLI::warning( sprintf( 'Charts still embed a core pattern. Keep core/block allowed until these are cleaned up: %s', implode( ', ', $embedding_chart_ids ) ) );
		}

		$unverified = $counts['total_source'] - $counts['verified_ok'];
		if ( $counts['pending_png'] > 0 ) {
			\WP_CLI::warning( sprintf( '%d templates have no preview image. Open each one in Step 4 of the wizard to capture it.', $counts['pending_png'] ) );
		}

		if ( self::parse_bool( $assoc_args, 'strict', false ) && $unverified > 0 ) {
			\WP_CLI::error( sprintf( 'Strict check failed: %d unverified.', $unverified ) );
		}
	}

	/**
	 * Move migrated chart patterns to the trash.
	 *
	 * Run this after the wizard reads templates. Synced patterns that a post
	 * still embeds are kept, and the posts are listed. The trash holds
	 * patterns for 30 days, so the step can be undone.
	 *
	 * ## OPTIONS
	 *
	 * [--dry-run=<bool>]
	 * : Report only. Defaults to true. Pass --dry-run=false to write.
	 *
	 * [--batch-size=<n>]
	 * : Patterns per batch. Maximum 100. Default 50.
	 *
	 * [--start-id=<id>]
	 * : Resume after this pattern ID.
	 *
	 * ## EXAMPLES
	 *
	 *     wp prc chart-templates retire-patterns
	 *     wp prc chart-templates retire-patterns --dry-run=false
	 *
	 * @subcommand retire-patterns
	 * @when after_wp_load
	 *
	 * @param array $args       Positional arguments.
	 * @param array $assoc_args Associative arguments.
	 */
	public function retire_patterns( $args, $assoc_args ): void {
		unset( $args );
		$dry_run  = self::parse_bool( $assoc_args, 'dry-run', true );
		$counts   = array(
			'trashed'              => 0,
			'would-trash'          => 0,
			'already-trashed'      => 0,
			'skipped-not-migrated' => 0,
			'skipped-referenced'   => 0,
		);
		$migrator = $this->get_migrator();

		\WP_CLI::log( $dry_run ? 'Dry run: no changes will be written.' : 'Live run.' );

		$this->each_pattern(
			$assoc_args,
			! $dry_run,
			function ( \WP_Post $pattern ) use ( $migrator, $dry_run, &$counts ): void {
				$result = $migrator->retire( $pattern, $dry_run );
				++$counts[ $result['status'] ];
				$line = sprintf( '#%d "%s": %s', $pattern->ID, $pattern->post_title, $result['message'] );
				if ( 'skipped-referenced' === $result['status'] ) {
					\WP_CLI::warning( $line . ' Posts: ' . implode( ', ', $result['referencing_ids'] ) );
					return;
				}
				\WP_CLI::log( $line );
			}
		);

		\WP_CLI::success( $this->format_counts( $counts ) );
	}

	/**
	 * Clamp a batch size into the allowed range.
	 *
	 * @param int $batch_size Requested size.
	 * @return int
	 */
	public static function clamp_batch_size( int $batch_size ): int {
		return min( max( 1, $batch_size ), self::MAX_BATCH_SIZE );
	}

	/**
	 * Pause between batches. Tests override this.
	 *
	 * @param int $seconds Seconds to pause.
	 */
	protected function pause( int $seconds ): void {
		sleep( $seconds ); // phpcs:ignore WordPress.WP.AlternativeFunctions.sleep -- VIP at-scale rule: protect cache and DB between batches.
	}

	/**
	 * Run a handler over every chart pattern in ID order.
	 *
	 * The query filter is the ID, not the offset, so a command that trashes
	 * patterns cannot skip rows.
	 *
	 * @param array    $assoc_args Associative arguments.
	 * @param bool     $writes     Whether the handler writes. Adds the VIP bulk guards.
	 * @param callable $handler    Called with each pattern.
	 */
	private function each_pattern( array $assoc_args, bool $writes, callable $handler ): void {
		$batch_size = self::clamp_batch_size( (int) ( $assoc_args['batch-size'] ?? 50 ) );
		$cursor     = max( 0, (int) ( $assoc_args['start-id'] ?? 0 ) );
		$term_ids   = $this->get_migrator()->get_pattern_term_ids();

		if ( empty( $term_ids ) ) {
			\WP_CLI::warning( 'No chart pattern categories found. Nothing to do.' );
			return;
		}

		if ( $writes ) {
			$this->start_bulk_operation();
		}

		try {
			$fetched = 0;
			do {
				$posts   = $this->fetch_batch( $term_ids, $cursor, $batch_size );
				$fetched = count( $posts );

				foreach ( $posts as $pattern ) {
					$cursor = (int) $pattern->ID;
					$handler( $pattern );
				}

				if ( ! empty( $posts ) ) {
					\WP_CLI::log( sprintf( 'Last ID: %d', $cursor ) );
				}

				$this->vip_inmemory_cleanup();

				if ( $fetched === $batch_size ) {
					$this->pause( self::PAUSE_SECONDS );
				}
			} while ( $fetched === $batch_size );
		} finally {
			if ( $writes ) {
				$this->end_bulk_operation();
			}
		}
	}

	/**
	 * Fetch the next batch of patterns after an ID.
	 *
	 * @param int[] $term_ids   Pattern category term IDs.
	 * @param int   $after_id   Return only IDs above this.
	 * @param int   $batch_size Batch size.
	 * @return \WP_Post[]
	 */
	private function fetch_batch( array $term_ids, int $after_id, int $batch_size ): array {
		$after_id_filter = static function ( $where ) use ( $after_id ) {
			global $wpdb;
			return $where . $wpdb->prepare( " AND {$wpdb->posts}.ID > %d", $after_id ); // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared -- table name only.
		};

		add_filter( 'posts_where', $after_id_filter );
		$posts = get_posts(
			array(
				'post_type'        => Chart_Template_Migrator::PATTERN_POST_TYPE,
				'post_status'      => self::PATTERN_STATUSES,
				'posts_per_page'   => $batch_size,
				'orderby'          => 'ID',
				'order'            => 'ASC',
				'no_found_rows'    => true,
				'suppress_filters' => false,
				'tax_query'        => array( // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_tax_query -- bounded CLI batch.
					array(
						'taxonomy' => Chart_Template_Migrator::PATTERN_TAXONOMY,
						'field'    => 'term_id',
						'terms'    => $term_ids,
					),
				),
			)
		);
		remove_filter( 'posts_where', $after_id_filter );

		return $posts;
	}

	/**
	 * Lazy migrator.
	 *
	 * @return Chart_Template_Migrator
	 */
	private function get_migrator(): Chart_Template_Migrator {
		if ( null === $this->migrator ) {
			$this->migrator = new Chart_Template_Migrator();
		}

		return $this->migrator;
	}

	/**
	 * Read a boolean flag. WP-CLI passes "false" as a string.
	 *
	 * @param array  $assoc_args Associative arguments.
	 * @param string $key        Flag name.
	 * @param bool   $fallback   Value when the flag is absent.
	 * @return bool
	 */
	private static function parse_bool( array $assoc_args, string $key, bool $fallback ): bool {
		if ( ! isset( $assoc_args[ $key ] ) ) {
			return $fallback;
		}

		return 'false' !== $assoc_args[ $key ] && (bool) $assoc_args[ $key ];
	}

	/**
	 * Format counters as one line.
	 *
	 * @param array<string, int> $counts Counters.
	 * @return string
	 */
	private function format_counts( array $counts ): string {
		$parts = array();
		foreach ( $counts as $label => $count ) {
			$parts[] = sprintf( '%s: %d', $label, $count );
		}

		return implode( ', ', $parts );
	}
}

if ( class_exists( 'WP_CLI' ) ) {
	\WP_CLI::add_command( 'prc chart-templates', __NAMESPACE__ . '\\Chart_Templates_CLI' );
}

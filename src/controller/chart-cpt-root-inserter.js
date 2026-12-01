/**
 * Which blocks may be inserted at the root of a chart post.
 *
 * The PHP allowlist (Content_Type::CHART_CPT_ALLOWED_BLOCKS) still permits
 * freeform inners inside the Controller. This list is only the post root,
 * the canvas under the wizard. A paragraph there is the native block editor.
 */

export const CHART_POST_TYPE = 'chart';

/**
 * Controller is the chart post's block. core/block stays so Create pattern
 * can replace it: PatternConvertButton checks canInsertBlockType('core/block')
 * on the Controller's parent, which is this root.
 */
export const CHART_CPT_ROOT_BLOCKS = [
	'prc-chart-builder/controller',
	'core/block',
];

/**
 * @param {Object}                args
 * @param {boolean}               args.canInsert    Decision from earlier checks.
 * @param {string|undefined}      args.blockName    Block type name.
 * @param {string|null|undefined} args.rootClientId Parent client id. Empty means the post root.
 * @param {string|null|undefined} args.postType     Current editor post type.
 * @return {boolean} Whether the block may be inserted.
 */
export function canInsertBlockOnChartPost({
	canInsert,
	blockName,
	rootClientId,
	postType,
}) {
	if (!canInsert || postType !== CHART_POST_TYPE) {
		return canInsert;
	}
	// Nested lists keep the editor allowlist, including freeform inners.
	if (rootClientId) {
		return canInsert;
	}
	return CHART_CPT_ROOT_BLOCKS.includes(blockName);
}

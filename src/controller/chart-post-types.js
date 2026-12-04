/**
 * Post types that host the chart wizard.
 */
export const CHART_POST_TYPE = 'chart';
export const CHART_TEMPLATE_POST_TYPE = 'chart_template';

const CHART_POST_TYPES = [CHART_POST_TYPE, CHART_TEMPLATE_POST_TYPE];

/**
 * @param {string|null|undefined} postType Editor post type.
 * @return {boolean} True for a chart or a chart template.
 */
export function isChartPostType(postType) {
	return CHART_POST_TYPES.includes(postType);
}

/**
 * @param {string|null|undefined} postType Editor post type.
 * @return {boolean} True for a chart template.
 */
export function isChartTemplatePostType(postType) {
	return CHART_TEMPLATE_POST_TYPE === postType;
}

/**
 * Which sidebar the wizard opens for a step.
 *
 * Charts close the sidebar outside the inspector steps. Templates keep the
 * document sidebar so designers can edit the template settings beside the wizard.
 *
 * @param {Object}  args
 * @param {string}  args.postType           Editor post type.
 * @param {boolean} args.showBlockInspector Whether the step needs the block inspector.
 * @return {string|null} Complementary area to open, or null to close the sidebar.
 */
export function getWizardSidebar({ postType, showBlockInspector }) {
	if (showBlockInspector) {
		return 'edit-post/block';
	}
	return isChartTemplatePostType(postType) ? 'edit-post/document' : null;
}

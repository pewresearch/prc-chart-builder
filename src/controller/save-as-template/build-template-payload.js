/**
 * Whether the modal has what a template needs.
 *
 * @param {Object} args
 * @param {string} args.title   Template name.
 * @param {string} args.content Serialized Controller block.
 * @return {boolean} True when the template can be saved.
 */
export function canSubmitTemplate({ title, content }) {
	return '' !== String(title ?? '').trim() && '' !== String(content ?? '');
}

/**
 * Body for `POST /wp/v2/chart-templates`.
 *
 * @param {Object}   args
 * @param {string}   args.title           Template name.
 * @param {string}   args.excerpt         Description.
 * @param {string}   args.content         Serialized Controller block.
 * @param {boolean}  args.publish         Publish to the picker, or save a draft.
 * @param {number[]} args.researchTeamIds Research team term IDs.
 * @param {number}   args.sourcePostId    Chart the template came from. 0 when unsaved.
 * @return {Object} REST request body.
 */
export function buildTemplatePayload({
	title,
	excerpt,
	content,
	publish,
	researchTeamIds,
	sourcePostId,
}) {
	const payload = {
		title: String(title ?? '').trim(),
		excerpt: String(excerpt ?? '').trim(),
		content,
		status: publish ? 'publish' : 'draft',
	};

	if (researchTeamIds?.length) {
		payload['research-teams'] = researchTeamIds;
	}
	if (sourcePostId) {
		payload.meta = { _source_chart_id: sourcePostId };
	}

	return payload;
}

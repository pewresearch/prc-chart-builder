import { store as coreStore } from '@wordpress/core-data';
import { useRegistry, useSelect } from '@wordpress/data';
import { store as editorStore } from '@wordpress/editor';
import { useCallback } from '@wordpress/element';

import { CHART_TEMPLATE_POST_TYPE } from '../chart-post-types';
import { TemplatePreviewPanel } from './template-preview-panel';

// Captures leave out the pane controls, so only the chart block is drawn.
const CHART_CAPTURE_SELECTOR = '.wp-block-prc-chart-builder-controller';

/**
 * Template preview panel wired to the template being edited.
 *
 * @param {Object}                 props
 * @param {() => HTMLElement|null} props.getPreviewPane Returns the Step 4 preview pane.
 * @return {import('react').ReactNode} The panel.
 */
export default function ConnectedTemplatePreviewPanel({ getPreviewPane }) {
	const registry = useRegistry();
	const { templateId, previewUrl } = useSelect((select) => {
		const editor = select(editorStore);
		const mediaId = editor.getEditedPostAttribute('featured_media') || 0;
		return {
			templateId: editor.getCurrentPostId(),
			previewUrl: mediaId
				? select(coreStore).getMedia(mediaId)?.source_url || ''
				: '',
		};
	}, []);

	const getTarget = useCallback(
		() => getPreviewPane()?.querySelector(CHART_CAPTURE_SELECTOR) ?? null,
		[getPreviewPane]
	);

	// Point the editor's copy of the template at its new preview image. The
	// record is read here, not when the panel rendered, so a save that finished
	// during the upload is not overwritten. Receiving a record creates no edit,
	// so the post stays clean.
	const handleSaved = useCallback(
		({ attachmentId }) => {
			const latest = registry
				.select(coreStore)
				.getEntityRecord(
					'postType',
					CHART_TEMPLATE_POST_TYPE,
					templateId
				);
			if (!latest) {
				return;
			}
			registry
				.dispatch(coreStore)
				.receiveEntityRecords('postType', CHART_TEMPLATE_POST_TYPE, {
					...latest,
					featured_media: attachmentId,
				});
		},
		[registry, templateId]
	);

	return (
		<TemplatePreviewPanel
			templateId={templateId}
			getTarget={getTarget}
			previewUrl={previewUrl}
			onSaved={handleSaved}
		/>
	);
}

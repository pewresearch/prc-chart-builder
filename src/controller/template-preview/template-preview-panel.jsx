import apiFetch from '@wordpress/api-fetch';
import { Button, Notice, PanelBody } from '@wordpress/components';
import { useCallback, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

import { captureElementPng } from './capture-element-png';
import './style.scss';

/**
 * Store a captured PNG as the template's preview image.
 *
 * @param {number} templateId Chart template post ID.
 * @param {Blob}   png        PNG captured in the browser.
 * @return {Promise<{attachmentId: number, previewUrl: string}>} Saved preview.
 */
function uploadTemplatePreview(templateId, png) {
	return apiFetch({
		path: `/prc-chart-builder/v1/chart-templates/${templateId}/preview`,
		method: 'POST',
		headers: { 'Content-Type': 'image/png' },
		body: png,
	});
}

/**
 * A hidden pane has no layout box, so the capture would be a blank frame.
 *
 * @param {HTMLElement|null} element Element to check.
 * @return {boolean} True when the element is rendered.
 */
function isShown(element) {
	return Boolean(element?.getClientRects().length);
}

/**
 * Preview image for a chart template, captured on request from the Step 4 preview pane.
 *
 * @param {Object}                 props
 * @param {number}                 props.templateId Chart template post ID.
 * @param {() => HTMLElement|null} props.getTarget  Returns the element to capture.
 * @param {string}                 props.previewUrl Saved preview image URL.
 * @param {Function}               [props.onSaved]  Called with `{attachmentId, previewUrl}` after an upload.
 * @return {import('react').ReactNode} The panel.
 */
export function TemplatePreviewPanel({
	templateId,
	getTarget,
	previewUrl,
	onSaved,
}) {
	const [capturedUrl, setCapturedUrl] = useState('');
	const [isCapturing, setIsCapturing] = useState(false);
	const [error, setError] = useState('');

	const capture = useCallback(async () => {
		const target = getTarget();
		if (!isShown(target)) {
			setError(
				__('Show the chart preview to capture it.', 'prc-chart-builder')
			);
			return;
		}
		setIsCapturing(true);
		setError('');
		try {
			const png = await captureElementPng(target);
			const saved = await uploadTemplatePreview(templateId, png);
			setCapturedUrl(saved.previewUrl);
			onSaved?.(saved);
		} catch (captureError) {
			setError(captureError?.message || String(captureError));
		} finally {
			setIsCapturing(false);
		}
	}, [getTarget, onSaved, templateId]);

	const shownUrl = capturedUrl || previewUrl;

	return (
		<PanelBody
			title={__('Generate template preview', 'prc-chart-builder')}
			initialOpen={false}
		>
			{shownUrl ? (
				<img
					className="prc-chart-template-preview__image"
					src={shownUrl}
					alt={__('Current template preview', 'prc-chart-builder')}
				/>
			) : (
				<p>{__('No preview yet.', 'prc-chart-builder')}</p>
			)}
			{error && (
				<Notice status="error" isDismissible={false}>
					{error}
				</Notice>
			)}
			<Button
				__next40pxDefaultSize
				variant="secondary"
				onClick={capture}
				isBusy={isCapturing}
				disabled={isCapturing}
			>
				{__('Capture preview', 'prc-chart-builder')}
			</Button>
		</PanelBody>
	);
}

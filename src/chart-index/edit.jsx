/**
 * WordPress Dependencies
 */
import { useEffect, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import apiFetch from '@wordpress/api-fetch';
import { useSelect } from '@wordpress/data';
import { InspectorControls, useBlockProps } from '@wordpress/block-editor';
import {
	Notice,
	PanelBody,
	Placeholder,
	SelectControl,
	Spinner,
	ToggleControl,
} from '@wordpress/components';

const WORKSPACES_PATH = '/prc-publish-workflows/v1/workspaces';

function isChartItem(item) {
	return (
		item.type === 'post' &&
		item.postType === 'chart' &&
		!item.missing &&
		item.status !== 'trash'
	);
}

export default function Edit({ attributes, setAttributes }) {
	const { workspaceId, showHeadings } = attributes;
	const blockProps = useBlockProps();
	const postId = useSelect(
		(select) => select('core/editor').getCurrentPostId(),
		[]
	);

	const [workspaces, setWorkspaces] = useState(null);
	const [workspaceDetail, setWorkspaceDetail] = useState(null);
	const [error, setError] = useState('');

	useEffect(() => {
		let cancelled = false;
		const holding = postId
			? apiFetch({
					path: `${WORKSPACES_PATH}?per_page=100&contains_post=${postId}`,
				})
			: Promise.resolve([]);
		const accessible = apiFetch({
			path: `${WORKSPACES_PATH}?per_page=100`,
		});

		Promise.all([holding, accessible])
			.then(([holdingList, accessibleList]) => {
				if (cancelled) {
					return;
				}
				setWorkspaces(accessibleList);
				if (!workspaceId) {
					const defaultId =
						holdingList[0]?.id ?? accessibleList[0]?.id ?? 0;
					if (defaultId) {
						setAttributes({ workspaceId: defaultId });
					}
				}
			})
			.catch(() => {
				if (!cancelled) {
					setWorkspaces([]);
				}
			});

		return () => {
			cancelled = true;
		};
	}, [postId, workspaceId, setAttributes]);

	useEffect(() => {
		if (!workspaceId) {
			setWorkspaceDetail(null);
			return;
		}
		let cancelled = false;
		setWorkspaceDetail(null);
		setError('');
		apiFetch({ path: `${WORKSPACES_PATH}/${workspaceId}` })
			.then((detail) => {
				if (!cancelled) {
					setWorkspaceDetail(detail);
				}
			})
			.catch(() => {
				if (!cancelled) {
					setError(
						__(
							'Could not load charts for this workspace.',
							'prc-chart-builder'
						)
					);
				}
			});

		return () => {
			cancelled = true;
		};
	}, [workspaceId]);

	const charts = (workspaceDetail?.items || []).filter(isChartItem);

	return (
		<div {...blockProps}>
			<InspectorControls>
				<PanelBody
					title={__('Workspace Chart Index', 'prc-chart-builder')}
				>
					{workspaces && workspaces.length > 0 && (
						<SelectControl
							label={__('Workspace', 'prc-chart-builder')}
							value={String(workspaceId || '')}
							options={workspaces.map((workspace) => ({
								label: workspace.title,
								value: String(workspace.id),
							}))}
							onChange={(value) =>
								setAttributes({
									workspaceId: parseInt(value, 10) || 0,
								})
							}
							__nextHasNoMarginBottom
							__next40pxDefaultSize
						/>
					)}
					<ToggleControl
						label={__('Show chart headings', 'prc-chart-builder')}
						help={__(
							'Renders each chart title as an H3 with an auto-generated anchor ID.',
							'prc-chart-builder'
						)}
						checked={showHeadings}
						onChange={(value) =>
							setAttributes({ showHeadings: value })
						}
						__nextHasNoMarginBottom
					/>
				</PanelBody>
			</InspectorControls>

			<Placeholder
				icon="chart-area"
				label={__('Workspace Chart Index', 'prc-chart-builder')}
				instructions={
					workspaceDetail?.title
						? `${__('Rendering all charts from:', 'prc-chart-builder')} ${workspaceDetail.title}`
						: __(
								'Select a workspace to render all of its charts with heading anchors.',
								'prc-chart-builder'
							)
				}
			>
				{workspaces === null && <Spinner />}
				{workspaces !== null && workspaces.length === 0 && (
					<Notice status="info" isDismissible={false}>
						{__(
							'No workspaces are available to you.',
							'prc-chart-builder'
						)}
					</Notice>
				)}
				{workspaces && workspaces.length > 0 && (
					<div style={{ width: '100%' }}>
						<SelectControl
							label={__('Workspace', 'prc-chart-builder')}
							value={String(workspaceId || '')}
							options={workspaces.map((workspace) => ({
								label: workspace.title,
								value: String(workspace.id),
							}))}
							onChange={(value) =>
								setAttributes({
									workspaceId: parseInt(value, 10) || 0,
								})
							}
							__nextHasNoMarginBottom
							__next40pxDefaultSize
						/>
						{error && (
							<div style={{ marginTop: '0.75em' }}>
								<Notice status="error" isDismissible={false}>
									{error}
								</Notice>
							</div>
						)}
						{workspaceId > 0 &&
							workspaceDetail === null &&
							!error && <Spinner />}
						{workspaceDetail && charts.length === 0 && (
							<p style={{ marginTop: '0.75em' }}>
								{__(
									'No charts in this workspace yet.',
									'prc-chart-builder'
								)}
							</p>
						)}
						{charts.length > 0 && (
							<ul style={{ marginTop: '0.75em' }}>
								{charts.map((chart) => (
									<li key={chart.objectId}>
										{chart.label}
										{chart.status !== 'publish'
											? ` (${chart.status})`
											: ''}
									</li>
								))}
							</ul>
						)}
					</div>
				)}
			</Placeholder>
		</div>
	);
}

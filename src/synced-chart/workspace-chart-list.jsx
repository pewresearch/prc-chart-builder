/**
 * WordPress Dependencies
 */
import { useEffect, useMemo, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import apiFetch from '@wordpress/api-fetch';
import { useSelect } from '@wordpress/data';
import {
	Button,
	CheckboxControl,
	Notice,
	SelectControl,
	Spinner,
	TextControl,
	// eslint-disable-next-line @wordpress/no-unsafe-wp-apis
	__experimentalHStack as HStack,
	// eslint-disable-next-line @wordpress/no-unsafe-wp-apis
	__experimentalVStack as VStack,
} from '@wordpress/components';

/**
 * Internal Dependencies
 */
import { collectSyncedChartRefs } from './flatten';

const WORKSPACES_PATH = '/prc-publish-workflows/v1/workspaces';

const STATUS_LABELS = {
	publish: __('Published', 'prc-chart-builder'),
	draft: __('Draft', 'prc-chart-builder'),
	future: __('Scheduled', 'prc-chart-builder'),
	private: __('Private', 'prc-chart-builder'),
	pending: __('Pending', 'prc-chart-builder'),
};

function isChartItem(item) {
	return (
		item.type === 'post' &&
		item.postType === 'chart' &&
		!item.missing &&
		item.status !== 'trash'
	);
}

function toChartRows(items) {
	const seen = new Set();
	const rows = [];
	for (const item of items) {
		if (!isChartItem(item) || seen.has(item.objectId)) {
			continue;
		}
		seen.add(item.objectId);
		rows.push({
			id: item.objectId,
			title: item.label,
			status: item.status,
		});
	}
	return rows;
}

/**
 * Lists the charts in a workspace so the editor can pick one without search.
 *
 * Auto-selects the workspace that already holds the current post when there
 * is one, otherwise the first workspace the user can view.
 *
 * @param {Object}   props
 * @param {Function} props.setAttributes
 * @param {Function} [props.onSelect]
 * @param {Function} [props.onSelectMultiple]
 * @param {Function} [props.onWorkspaceChange]
 */
export default function WorkspaceChartList({
	setAttributes,
	onSelect,
	onSelectMultiple,
	onWorkspaceChange,
}) {
	const { postId, blocks } = useSelect(
		(select) => ({
			postId: select('core/editor').getCurrentPostId(),
			blocks: select('core/block-editor').getBlocks(),
		}),
		[]
	);
	const existingRefs = useMemo(
		() => collectSyncedChartRefs(blocks),
		[blocks]
	);

	const [workspaces, setWorkspaces] = useState(null);
	const [workspaceId, setWorkspaceId] = useState(0);
	const [charts, setCharts] = useState(null);
	const [selectedIds, setSelectedIds] = useState([]);
	const [query, setQuery] = useState('');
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
				setWorkspaceId(
					holdingList[0]?.id ?? accessibleList[0]?.id ?? 0
				);
			})
			.catch(() => {
				if (!cancelled) {
					setWorkspaces([]);
				}
			});

		return () => {
			cancelled = true;
		};
	}, [postId]);

	useEffect(() => {
		onWorkspaceChange?.(workspaceId);
	}, [workspaceId, onWorkspaceChange]);

	useEffect(() => {
		if (!workspaceId) {
			setCharts([]);
			return;
		}
		let cancelled = false;
		setCharts(null);
		setSelectedIds([]);
		setError('');
		apiFetch({ path: `${WORKSPACES_PATH}/${workspaceId}` })
			.then((detail) => {
				if (!cancelled) {
					setCharts(toChartRows(detail.items || []));
				}
			})
			.catch(() => {
				if (!cancelled) {
					setCharts([]);
					setError(
						__(
							'Could not load this workspace. Try again or switch to All charts.',
							'prc-chart-builder'
						)
					);
				}
			});

		return () => {
			cancelled = true;
		};
	}, [workspaceId]);

	if (workspaces === null) {
		return <Spinner />;
	}

	if (workspaces.length === 0) {
		return (
			<Notice status="info" isDismissible={false}>
				{__(
					'No workspaces are available to you. Use All charts instead.',
					'prc-chart-builder'
				)}
			</Notice>
		);
	}

	const needle = query.trim().toLowerCase();
	const visibleCharts = (charts || []).filter(
		(chart) => '' === needle || chart.title.toLowerCase().includes(needle)
	);
	const allowMultiSelect = typeof onSelectMultiple === 'function';

	function toggleSelection(id, checked) {
		setSelectedIds((prev) => {
			if (checked) {
				return prev.includes(id) ? prev : [...prev, id];
			}
			return prev.filter((item) => item !== id);
		});
	}

	function renderBadges(chart) {
		return (
			<span className="prc-synced-chart-workspace-list__badges">
				{chart.status !== 'publish' && (
					<span className="prc-synced-chart-workspace-list__badge">
						{STATUS_LABELS[chart.status] ?? chart.status}
					</span>
				)}
				{existingRefs.has(chart.id) && (
					<span className="prc-synced-chart-workspace-list__badge is-in-post">
						{__('Already in post', 'prc-chart-builder')}
					</span>
				)}
			</span>
		);
	}

	return (
		<VStack spacing={3} className="prc-synced-chart-workspace-list">
			<SelectControl
				label={__('Workspace', 'prc-chart-builder')}
				value={String(workspaceId)}
				options={workspaces.map((workspace) => ({
					label: workspace.title,
					value: String(workspace.id),
				}))}
				onChange={(value) => setWorkspaceId(parseInt(value, 10))}
				__nextHasNoMarginBottom
				__next40pxDefaultSize
			/>
			<TextControl
				label={__('Filter charts', 'prc-chart-builder')}
				value={query}
				onChange={setQuery}
				__nextHasNoMarginBottom
				__next40pxDefaultSize
			/>
			{error && (
				<Notice status="error" isDismissible={false}>
					{error}
				</Notice>
			)}
			{charts === null && <Spinner />}
			{charts !== null && visibleCharts.length === 0 && !error && (
				<p className="prc-synced-chart-workspace-list__empty">
					{__('No charts in this workspace.', 'prc-chart-builder')}
				</p>
			)}
			{visibleCharts.length > 0 && (
				<ul className="prc-synced-chart-workspace-list__items">
					{visibleCharts.map((chart) => (
						<li
							key={chart.id}
							className="prc-synced-chart-workspace-list__row"
						>
							{allowMultiSelect ? (
								<CheckboxControl
									__nextHasNoMarginBottom
									className="prc-synced-chart-workspace-list__check"
									label={chart.title}
									checked={selectedIds.includes(chart.id)}
									onChange={(checked) =>
										toggleSelection(chart.id, checked)
									}
								/>
							) : (
								<Button
									variant="tertiary"
									className="prc-synced-chart-workspace-list__item"
									__next40pxDefaultSize
									onClick={() => {
										setAttributes({ ref: chart.id });
										onSelect?.(chart.id);
									}}
								>
									<span className="prc-synced-chart-workspace-list__title">
										{chart.title}
									</span>
								</Button>
							)}
							{renderBadges(chart)}
						</li>
					))}
				</ul>
			)}
			{allowMultiSelect && visibleCharts.length > 0 && (
				<HStack
					spacing={2}
					justify="flex-start"
					className="prc-synced-chart-workspace-list__actions"
				>
					{selectedIds.length > 0 && (
						<Button
							variant="primary"
							__next40pxDefaultSize
							onClick={() => onSelectMultiple(selectedIds)}
						>
							{`${__('Insert selected', 'prc-chart-builder')} (${selectedIds.length})`}
						</Button>
					)}
					<Button
						variant="secondary"
						__next40pxDefaultSize
						onClick={() =>
							onSelectMultiple(
								visibleCharts.map((chart) => chart.id)
							)
						}
					>
						{`${__('Insert all', 'prc-chart-builder')} (${visibleCharts.length})`}
					</Button>
				</HStack>
			)}
		</VStack>
	);
}

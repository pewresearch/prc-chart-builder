/**
 * Ask where each dropped series' styles go after a data change.
 */
import {
	Button,
	__experimentalConfirmDialog as ConfirmDialog,
	Notice,
	SelectControl,
	__experimentalHStack as HStack,
	__experimentalVStack as VStack,
} from '@wordpress/components';
import { useBlockEditContext } from '@wordpress/block-editor';
import { useDispatch, useSelect } from '@wordpress/data';
import { useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

import WizardControlTip from '../../shared/wizard-ui/wizard-control-tip';
import { remapSelections, resolveRemapChoices } from '../utils/series-preview';

// By name: the controller bundle renders this notice too and must not register the store again.
const CHART_STORE = 'prc-chart-builder/chart';

/**
 * Choices live in the chart store so the chart preview draws them before Apply.
 *
 * @param {Object}   props
 * @param {Object}   props.attributes    Chart block attributes.
 * @param {Function} props.setAttributes Chart block setAttributes.
 * @param {string}   [props.clientId]    Chart block client ID. Defaults to the block being edited.
 */
export default function SeriesRemapNotice({
	attributes,
	setAttributes,
	clientId,
}) {
	const blockClientId = useBlockEditContext().clientId;
	const chartClientId = clientId ?? blockClientId;
	const choices = useSelect(
		(select) => select(CHART_STORE).getSeriesPreview(chartClientId).choices,
		[chartClientId]
	);
	const { setSeriesRemapChoices } = useDispatch(CHART_STORE);
	const [isConfirmingKeepAll, setIsConfirmingKeepAll] = useState(false);
	const pending = attributes.pendingSeriesRemap ?? {};
	const pendingNames = Object.keys(pending);

	if (pendingNames.length === 0) {
		return null;
	}

	const { rows, selected } = remapSelections(attributes, choices ?? {});

	const optionsFor = (row) => {
		// Only explicit picks: a preselected guess must stay available to other rows.
		const takenElsewhere = new Set(
			rows
				.filter((other) => other.key !== row.key)
				.map((other) => choices?.[other.key])
				.filter(Boolean)
		);
		return [
			{
				label: __(
					'Keep unmapped, use default styles',
					'prc-chart-builder'
				),
				value: '',
			},
			...pendingNames
				.filter(
					(name) =>
						(pending[name]?.source ?? null) === row.source &&
						!takenElsewhere.has(name)
				)
				.map((name) => ({ label: name, value: name })),
		];
	};

	const applyChoices = (rowChoices) => {
		setAttributes(resolveRemapChoices(attributes, rowChoices));
		setSeriesRemapChoices(chartClientId, null);
	};
	const apply = () => applyChoices(choices);
	const keepAllUnmapped = () => {
		setIsConfirmingKeepAll(false);
		applyChoices(Object.fromEntries(rows.map((row) => [row.key, ''])));
	};

	const intro = __(
		'New data source dropped existing series. Would you like to remap styles and rendering for existing series to new series?',
		'prc-chart-builder'
	);

	return (
		<Notice
			status="warning"
			isDismissible={false}
			className="prc-chart-series-remap-notice"
			// Without a string, Notice renders its children to text to announce them, running the select rows' hooks inside Notice, so a change in row count breaks the hook order.
			spokenMessage={intro}
		>
			<VStack spacing={3}>
				<div className="prc-chart-modal__control-label-with-tip">
					<strong>{intro}</strong>
					<WizardControlTip
						label={__(
							'Help: series names changed',
							'prc-chart-builder'
						)}
						text={__(
							'Each row is a series in your new data. Choose which dropped series it should copy its look from: color, pattern, legend label, and position. Each dropped series can go to one new series. When you click Apply, any dropped series you did not choose loses its saved look for good.',
							'prc-chart-builder'
						)}
					/>
				</div>
				{rows.length > 0 ? (
					<div
						role="table"
						aria-label={__('Series remap', 'prc-chart-builder')}
						className="prc-chart-series-remap-notice__grid"
					>
						<div
							role="row"
							className="prc-chart-series-remap-notice__row prc-chart-series-remap-notice__row--head"
						>
							<span role="columnheader">
								{__('New series', 'prc-chart-builder')}
							</span>
							<span role="columnheader">
								{__(
									'Dropped existing series',
									'prc-chart-builder'
								)}
							</span>
						</div>
						{rows.map((row) => (
							<div
								key={row.key}
								role="row"
								className="prc-chart-series-remap-notice__row"
							>
								<span
									role="rowheader"
									className="prc-chart-series-remap-notice__name"
								>
									{row.name}
								</span>
								<div role="cell">
									<SelectControl
										data-series={row.name}
										label={sprintf(
											/* translators: %s: series name the new data added. */
											__(
												'Dropped existing series for “%s”',
												'prc-chart-builder'
											),
											row.name
										)}
										hideLabelFromVision
										value={selected[row.key] ?? ''}
										options={optionsFor(row)}
										onChange={(value) =>
											setSeriesRemapChoices(
												chartClientId,
												{
													...choices,
													[row.key]: value,
												}
											)
										}
										__next40pxDefaultSize
										__nextHasNoMarginBottom
									/>
								</div>
							</div>
						))}
					</div>
				) : (
					<p className="prc-chart-series-remap-notice__empty">
						{sprintf(
							/* translators: %s: comma-separated series names the new data no longer has. */
							__(
								'No new series can take these styles: %s.',
								'prc-chart-builder'
							),
							pendingNames.join(', ')
						)}
					</p>
				)}
				<HStack justify="flex-start" spacing={2}>
					<Button
						variant="primary"
						onClick={apply}
						__next40pxDefaultSize
					>
						{__('Apply', 'prc-chart-builder')}
					</Button>
					{rows.length > 1 && (
						<Button
							variant="secondary"
							onClick={() => setIsConfirmingKeepAll(true)}
							__next40pxDefaultSize
						>
							{__('Keep all unmapped', 'prc-chart-builder')}
						</Button>
					)}
				</HStack>
				<ConfirmDialog
					isOpen={isConfirmingKeepAll}
					confirmButtonText={__('Remove styles', 'prc-chart-builder')}
					onConfirm={keepAllUnmapped}
					onCancel={() => setIsConfirmingKeepAll(false)}
				>
					{sprintf(
						/* translators: %s: comma-separated dropped series names. */
						__(
							'Keep every new series on default styles? This removes the saved styles of these dropped series: %s. Undo brings them back.',
							'prc-chart-builder'
						),
						pendingNames.join(', ')
					)}
				</ConfirmDialog>
			</VStack>
		</Notice>
	);
}

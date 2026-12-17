/**
 * Tick label offset and anchor controls for one axis in the wizard.
 */
import {
	__experimentalToggleGroupControl as ToggleGroupControl,
	__experimentalToggleGroupControlOption as ToggleGroupControlOption,
	__experimentalVStack as VStack,
	Flex,
	FlexItem,
	__experimentalNumberControl as NumberControl,
} from '@wordpress/components';
import { __ } from '@wordpress/i18n';

import { formatOptionalInteger } from '../../chart/utils/helpers';
import { useViewportChips } from '../wizard-ui/viewport-override-chips';
import WizardControlTip from '../wizard-ui/wizard-control-tip';

const ANCHOR_OPTIONS = [
	{ value: 'start', label: __('Start', 'prc-chart-builder') },
	{ value: 'middle', label: __('Middle', 'prc-chart-builder') },
	{ value: 'end', label: __('End', 'prc-chart-builder') },
];

/**
 * @param {Object}   props
 * @param {Object}   props.attributes               Block attributes.
 * @param {Function} props.setAttributes            Block setAttributes.
 * @param {string}   props.axisKey                  `independentAxis` or `dependentAxis`.
 * @param {Object}   props.axis                     Axis attributes for the current viewport.
 * @param {Function} props.updateAttributeForDevice Viewport-aware attribute writer.
 */
export default function TickLabelPositionControls({
	attributes,
	setAttributes,
	axisKey,
	axis,
	updateAttributeForDevice,
}) {
	const viewportChips = useViewportChips(attributes, setAttributes);
	const tickLabels = axis.tickLabels ?? {};
	const setTickLabel = (key, value) =>
		updateAttributeForDevice(axisKey, {
			tickLabels: { ...tickLabels, [key]: value },
		});

	return (
		<VStack spacing={3}>
			<div className="prc-chart-modal__control-label-with-tip">
				<span className="components-base-control__label">
					{__('Tick label position', 'prc-chart-builder')}
				</span>
				<WizardControlTip
					label={__('Help: tick label position', 'prc-chart-builder')}
					text={__(
						'Tick labels can refer to series labels, values or years depending on your chart type.',
						'prc-chart-builder'
					)}
				/>
			</div>
			<Flex gap={4}>
				<FlexItem>
					<NumberControl
						isDragEnabled={false}
						label={__('Offset X', 'prc-chart-builder')}
						value={tickLabels.dx}
						onChange={(value) =>
							setTickLabel('dx', formatOptionalInteger(value))
						}
					/>
					{viewportChips(axisKey, 'tickLabels.dx')}
				</FlexItem>
				<FlexItem>
					<NumberControl
						isDragEnabled={false}
						label={__('Offset Y', 'prc-chart-builder')}
						value={tickLabels.dy}
						onChange={(value) =>
							setTickLabel('dy', formatOptionalInteger(value))
						}
					/>
					{viewportChips(axisKey, 'tickLabels.dy')}
				</FlexItem>
			</Flex>
			<ToggleGroupControl
				__next40pxDefaultSize
				__nextHasNoMarginBottom
				isBlock
				label={__('Tick label vertical anchor', 'prc-chart-builder')}
				value={tickLabels.verticalAnchor}
				onChange={(value) => setTickLabel('verticalAnchor', value)}
			>
				{ANCHOR_OPTIONS.map((option) => (
					<ToggleGroupControlOption key={option.value} {...option} />
				))}
			</ToggleGroupControl>
			{viewportChips(axisKey, 'tickLabels.verticalAnchor')}
			<ToggleGroupControl
				__next40pxDefaultSize
				__nextHasNoMarginBottom
				isBlock
				label={__('Tick label text anchor', 'prc-chart-builder')}
				value={tickLabels.textAnchor}
				onChange={(value) => setTickLabel('textAnchor', value)}
			>
				{ANCHOR_OPTIONS.map((option) => (
					<ToggleGroupControlOption key={option.value} {...option} />
				))}
			</ToggleGroupControl>
			{viewportChips(axisKey, 'tickLabels.textAnchor')}
		</VStack>
	);
}

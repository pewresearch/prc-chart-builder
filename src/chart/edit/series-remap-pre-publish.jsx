/**
 * Pre-publish warning for charts with dropped series still to resolve.
 */
import { store as blockEditorStore } from '@wordpress/block-editor';
import { useSelect } from '@wordpress/data';
import { PluginPrePublishPanel } from '@wordpress/editor';
import { useMemo } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

import { collectPendingSeries } from '../utils/collect-pending-series';

export default function SeriesRemapPrePublish() {
	const blocks = useSelect(
		(select) => select(blockEditorStore).getBlocks(),
		[]
	);
	const charts = useMemo(() => collectPendingSeries(blocks), [blocks]);

	if (charts.length === 0) {
		return null;
	}

	return (
		<PluginPrePublishPanel
			title={__('Series names changed', 'prc-chart-builder')}
			initialOpen
		>
			<p>
				{__(
					'These charts have series the new data no longer has. Their styles are kept, but new series use palette defaults until you choose a series in Style Chart > Colors.',
					'prc-chart-builder'
				)}
			</p>
			<ul>
				{charts.map((chart) => (
					<li key={chart.clientId}>
						{sprintf(
							/* translators: 1: chart title, 2: comma-separated series names. */
							__('%1$s: %2$s', 'prc-chart-builder'),
							chart.title ||
								__('Untitled chart', 'prc-chart-builder'),
							chart.names.join(', ')
						)}
					</li>
				))}
			</ul>
		</PluginPrePublishPanel>
	);
}

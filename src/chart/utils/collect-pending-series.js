/**
 * Charts in a block tree that still have dropped series to resolve.
 *
 * @param {Array} blocks Block tree from the block editor store.
 * @return {Array<{clientId: string, title: string, names: string[]}>} One entry per chart.
 */
export function collectPendingSeries(blocks = []) {
	return blocks.flatMap((block) => {
		const nested = collectPendingSeries(block.innerBlocks);
		if (block.name !== 'prc-chart-builder/chart') {
			return nested;
		}
		const names = Object.keys(block.attributes?.pendingSeriesRemap ?? {});
		if (names.length === 0) {
			return nested;
		}
		return [
			{
				clientId: block.clientId,
				title: block.attributes?.metadata?.title ?? '',
				names,
			},
			...nested,
		];
	});
}

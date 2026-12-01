/**
 * True when another controller block in the editor shares this Chart ID.
 *
 * @param {Array<{clientId: string, attributes?: {id?: string}}>} controllers Controllers in the editor.
 * @param {string}                                                clientId    Current controller client id.
 * @param {string}                                                id          Chart id to check.
 * @return {boolean} Whether a sibling controller uses the same id.
 */
export function hasSiblingDuplicateChartId(controllers, clientId, id) {
	if (!id || !Array.isArray(controllers)) {
		return false;
	}

	return controllers.some(
		(block) => block?.clientId !== clientId && block?.attributes?.id === id
	);
}

/**
 * Post that owns a controller: the synced chart post when the controller is
 * edited through a synced-chart embed, else the post being edited. A
 * future-revision fork counts as its parent so fork edits and merges keep ids.
 *
 * @param {Object}        options
 * @param {number|string} [options.refId]         Synced chart post id from block context.
 * @param {number|string} [options.currentPostId] Post being edited.
 * @param {number|string} [options.forkParentId]  `_prc_fork_parent` of the post being edited.
 * @return {number|undefined} Owner post id.
 */
export function resolveOwnerPostId({ refId, currentPostId, forkParentId }) {
	const ownerPostId = Number(refId || forkParentId || currentPostId);
	return ownerPostId > 0 ? ownerPostId : undefined;
}

/**
 * Decide how a mounting controller's `id` and `idOriginPostId` must change.
 *
 * `idOriginPostId` records the post that owned the controller when its id was
 * set. A controller whose origin is a different post was copied in, so it
 * gets a fresh id. The result is idempotent: once applied, the next mount of
 * the same controller returns null.
 *
 * @param {Object}       options
 * @param {string}       [options.id]             Saved controller id.
 * @param {number}       [options.idOriginPostId] Post that owned the id.
 * @param {number}       [options.ownerPostId]    Post that owns the controller now.
 * @param {string}       options.fallbackId       Id for a controller that has none.
 * @param {() => string} options.generateId       Makes a fresh unique id.
 * @return {{attributes: Object, isRegenerated: boolean, persist: boolean}|null} Change to apply, or null.
 */
export function resolveControllerIdUpdate({
	id,
	idOriginPostId,
	ownerPostId,
	fallbackId,
	generateId,
}) {
	if (!id) {
		return {
			attributes: ownerPostId
				? { id: fallbackId, idOriginPostId: ownerPostId }
				: { id: fallbackId },
			isRegenerated: false,
			persist: true,
		};
	}

	if (
		idOriginPostId &&
		ownerPostId &&
		Number(idOriginPostId) !== ownerPostId
	) {
		return {
			attributes: { id: generateId(), idOriginPostId: ownerPostId },
			isRegenerated: true,
			persist: true,
		};
	}

	// Legacy controllers predate the origin. Record it without marking the
	// post dirty, so opening an existing chart does not prompt a save.
	if (!idOriginPostId && ownerPostId) {
		return {
			attributes: { idOriginPostId: ownerPostId },
			isRegenerated: false,
			persist: false,
		};
	}

	return null;
}

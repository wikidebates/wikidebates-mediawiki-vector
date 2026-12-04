/**
 * Opt-in adapter for the native Codex search client. The extension is optional.
 *
 * @param {MwMap} config
 * @param {Object} nativeClient
 * @param {Function} generateUrl
 * @return {Object}
 */
function wikidebatesSearchClient( config, nativeClient, generateUrl ) {
	if ( config.get( 'wgWikidebatesNativeSearchEnabled' ) !== true ||
		config.get( 'wgVectorSearchApiUrl' ) ) {
		return nativeClient;
	}
	const moduleName = 'ext.wikidebates.nativeSearch.client';
	return {
		wikidebatesGrouped: true,
		/**
		 * @param {string} q
		 * @param {number} [limit]
		 * @param {boolean} [showDescription]
		 * @return {Object}
		 */
		fetchByTitle( q, limit = 10, showDescription = true ) {
			const fallback = () => nativeClient.fetchByTitle( q, limit, showDescription );
			if ( mw.loader.getState( moduleName ) === 'ready' ) {
				try {
					return mw.loader.require( moduleName ).vector( q, limit, fallback, generateUrl );
				} catch ( e ) {
					// An older or incompatible extension must not disable search.
				}
			}
			return fallback();
		}
	};
}

module.exports = wikidebatesSearchClient;

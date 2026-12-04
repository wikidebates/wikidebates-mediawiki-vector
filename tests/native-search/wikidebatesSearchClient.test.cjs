const { test } = require( 'node:test' );
const assert = require( 'node:assert/strict' );
const adapt = require( '../../resources/skins.vector.search/wikidebatesSearchClient.js' );
const native = { fetchByTitle: ( ...args ) => ( { native: args } ) };
const config = ( values ) => ( { get: ( key ) => values[ key ] } );
const enabled = config( { wgWikidebatesNativeSearchEnabled: true } );
const url = ( page ) => page.title;

test( 'disabled or remote REST client is unchanged', () => {
	assert.equal( adapt( config( {} ), native, url ), native );
	assert.equal( adapt( config( { wgWikidebatesNativeSearchEnabled: true, wgVectorSearchApiUrl: '/other' } ), native, url ), native );
} );
test( 'module not ready or incompatible: native search', () => {
	global.mw = { loader: { getState: () => 'loading' } };
	const client = adapt( enabled, native, url );
	assert.deepEqual( client.fetchByTitle( 'nucl', 10, false ), { native: [ 'nucl', 10, false ] } );
	mw.loader = { getState: () => 'ready', require: () => ( {} ) };
	assert.deepEqual( client.fetchByTitle( 'nucl' ), { native: [ 'nucl', 10, true ] } );
} );
test( 'ready extension uses shared adapter and retains exact native fallback', () => {
	global.mw = { loader: { getState: () => 'ready', require: () => ( { vector( q, limit, fallback, generateUrl ) {
		assert.equal( generateUrl( { title: 'Target' } ), 'Target' );
		assert.deepEqual( fallback(), { native: [ q, limit, false ] } );
		return { grouped: true };
	} } ) } };
	assert.deepEqual( adapt( enabled, native, url ).fetchByTitle( 'nucl', 8, false ), { grouped: true } );
} );

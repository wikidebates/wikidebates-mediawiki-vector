'use strict';

// Entry point copied into the disposable Core HTTP lab. Run the new
// contract AND the original FR/EN native search and fallback tests.
const path = require( 'node:path' );
const { spawnSync } = require( 'node:child_process' );

for ( const name of [ 'appearanceLazySearch.cjs', 'browser-original.cjs' ] ) {
	const result = spawnSync( process.execPath, [ path.join( __dirname, name ) ], { stdio: 'inherit' } );
	if ( result.error ) throw result.error;
	if ( result.status !== 0 ) process.exit( result.status || 1 );
}

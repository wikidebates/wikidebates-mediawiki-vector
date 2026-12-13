<?php
// Loaded only by the disposable native HTTP lab, never by the skin.
if ( getenv( 'WD_NATIVE_SEARCH_DISPOSABLE' ) !== '1' ||
	!is_file( getenv( 'WD_NATIVE_SEARCH_LAB' ) . '/.disposable' ) ) {
	throw new RuntimeException( 'Disposable toolbar fixture required' );
}

$wdToolbarFixture = static function ( $skin ): string {
	return $skin->getRequest()->getVal( 'wd-toolbar-fixture', '' );
};
$wgHooks['SkinTemplateNavigation::Universal'][] = static function ( $skin, &$navigation ) use ( $wdToolbarFixture ) {
	$mode = $wdToolbarFixture( $skin );
	if ( !in_array( $mode, [ 'empty', 'tool', 'tab', 'portal' ], true ) ) {
		return;
	}
	foreach ( [ 'associated-pages', 'namespaces', 'views', 'actions', 'variants', 'views-overflow' ] as $name ) {
		$navigation[$name] = [];
	}
	if ( $mode === 'tab' ) {
		$navigation['associated-pages']['wd-fixture'] = [
			'id' => 'ca-wd-server-fixture',
			'text' => 'Fixture tab',
			'href' => '#fixture'
		];
	}
};
$wgHooks['SidebarBeforeOutput'][] = static function ( $skin, &$sidebar ) use ( $wdToolbarFixture ) {
	$mode = $wdToolbarFixture( $skin );
	if ( !in_array( $mode, [ 'empty', 'tool', 'tab', 'portal' ], true ) ) {
		return;
	}
	$afterToolbox = false;
	foreach ( $sidebar as $key => &$items ) {
		if ( $key === 'TOOLBOX' ) {
			$afterToolbox = true;
		}
		if ( $afterToolbox && $key !== 'LANGUAGES' ) {
			$items = [];
		}
	}
	unset( $items );
	$sidebar['TOOLBOX'] = $mode === 'tool' ? [
		'wd-fixture' => [
			'id' => 't-wd-server-fixture',
			'text' => 'Fixture tool',
			'href' => '#fixture'
		]
	] : [];
};
$wgHooks['SkinAfterPortlet'][] = static function ( $skin, $name, &$html ) use ( $wdToolbarFixture ) {
	if ( $wdToolbarFixture( $skin ) === 'portal' && $name === 'tb' ) {
		$html .= '<a id="t-wd-portal-fixture" href="#fixture">Fixture portal</a>';
	}
};

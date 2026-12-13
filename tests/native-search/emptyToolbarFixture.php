<?php
// Loaded only by the disposable native HTTP lab, never by the skin.
if ( getenv( 'WD_NATIVE_SEARCH_DISPOSABLE' ) !== '1' ||
	!is_file( getenv( 'WD_NATIVE_SEARCH_LAB' ) . '/.disposable' ) ) {
	throw new RuntimeException( 'Disposable toolbar fixture required' );
}

// The existing generic skin tests deliberately exercise an enabled toolbox.
$wdToolbarMode = $_GET['wd-toolbar-fixture'] ?? '';
$wgVectorWikidebatesToolbarPolicy = is_string( $wdToolbarMode ) &&
	str_starts_with( $wdToolbarMode, 'policy-' );
$wdToolbarFixture = static function ( $skin ): string {
	$mode = $skin->getRequest()->getVal( 'wd-toolbar-fixture', '' );
	return str_starts_with( $mode, 'policy-' ) ? substr( $mode, 7 ) : $mode;
};

// The appearance lab does not load PageForms. Provide only the public page
// names to test the same server-side special-page policy without form writes.
class WdToolbarFixtureRunQuery extends SpecialPage {
	public function __construct() {
		parent::__construct( 'RunQuery' );
	}
	public function execute( $subPage ) {
		$this->setHeaders();
		$this->getOutput()->addHTML( '<p>Toolbar fixture</p>' );
	}
}
class WdToolbarFixtureFormEdit extends SpecialPage {
	public function __construct() {
		parent::__construct( 'FormEdit' );
	}
	public function execute( $subPage ) {
		$this->setHeaders();
		$this->getOutput()->addHTML( '<p>Toolbar fixture</p>' );
	}
}
$wgSpecialPages['RunQuery'] = WdToolbarFixtureRunQuery::class;
$wgSpecialPages['FormEdit'] = WdToolbarFixtureFormEdit::class;
$wgHooks['SkinTemplateNavigation::Universal'][] = static function ( $skin, &$navigation ) use ( $wdToolbarFixture ) {
	$mode = $wdToolbarFixture( $skin );
	if ( !in_array( $mode, [ 'empty', 'tool', 'tab', 'portal', 'action', 've', 'talk' ], true ) ) {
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
	} elseif ( $mode === 'action' ) {
		$navigation['actions']['wd-action'] = [
			'id' => 'ca-wd-visible-action',
			'text' => 'Fixture action',
			'href' => '#fixture'
		];
	} elseif ( $mode === 've' ) {
		$navigation['views']['ve-edit'] = [
			'text' => 'Fixture visual edit',
			'href' => '#fixture'
		];
	} elseif ( $mode === 'talk' ) {
		$navigation['associated-pages']['talk'] = [
			'context' => 'talk',
			'text' => 'Fixture talk',
			'href' => '#fixture'
		];
	}
};
$wgHooks['SidebarBeforeOutput'][] = static function ( $skin, &$sidebar ) use ( $wdToolbarFixture ) {
	$mode = $wdToolbarFixture( $skin );
	if ( !in_array( $mode, [ 'empty', 'tool', 'tab', 'portal', 'action', 've', 'talk' ], true ) ) {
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

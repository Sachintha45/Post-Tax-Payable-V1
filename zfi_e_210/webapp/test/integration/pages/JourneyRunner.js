sap.ui.define([
    "sap/fe/test/JourneyRunner",
	"zfie210/zfie210/test/integration/pages/HeaderList",
	"zfie210/zfie210/test/integration/pages/HeaderObjectPage"
], function (JourneyRunner, HeaderList, HeaderObjectPage) {
    'use strict';

    var runner = new JourneyRunner({
        launchUrl: sap.ui.require.toUrl('zfie210/zfie210') + '/test/flp.html#app-preview',
        pages: {
			onTheHeaderList: HeaderList,
			onTheHeaderObjectPage: HeaderObjectPage
        },
        async: true
    });

    return runner;
});


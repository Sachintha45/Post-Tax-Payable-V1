sap.ui.define([
    "sap/ui/test/opaQunit",
    "./pages/JourneyRunner"
], function (opaTest, runner) {
    "use strict";

    function journey() {
        QUnit.module("First journey");

        opaTest("Start application", function (Given, When, Then) {
            Given.iStartMyApp();

            Then.onTheHeaderList.iSeeThisPage();
            Then.onTheHeaderList.onFilterBar().iCheckFilterField("Company Code");
            Then.onTheHeaderList.onFilterBar().iCheckFilterField("Journal Entry Date");
            Then.onTheHeaderList.onFilterBar().iCheckFilterField("Posting Date");
            Then.onTheHeaderList.onFilterBar().iCheckFilterField("Status");
            Then.onTheHeaderList.onFilterBar().iCheckFilterField("Document Number");
            Then.onTheHeaderList.onTable().iCheckColumns(19, {"CompCode":{"header":"Company Code"},"JeType":{"header":"Journal Entry Type"},"JeDate":{"header":"Journal Entry Date"},"PostingDate":{"header":"Posting Date"},"Currency":{"header":"Currency"},"LedgerGrp":{"header":"Ledger Group"},"Reference":{"header":"Reference"},"HeaderText":{"header":"Header Text"},"ExchRate":{"header":"Exchange Rate"},"TransDate":{"header":"Translation Date"},"Period":{"header":"Period"},"IcTransac":{"header":"Intercompany Transaction"},"PartnerBa":{"header":"Partner Business Area"},"Status":{"header":"Status"},"Message":{"header":"Char255"},"DocNumber":{"header":"Document Number"},"FiscYear":{"header":"Fiscal Year"},"CreatedBy":{"header":"User Name"},"CreatedAt":{"header":"Time Stamp"}});

        });


        opaTest("Navigate to ObjectPage", function (Given, When, Then) {
            // Note: this test will fail if the ListReport page doesn't show any data
            
            When.onTheHeaderList.onFilterBar().iExecuteSearch();
            
            Then.onTheHeaderList.onTable().iCheckRows();

            When.onTheHeaderList.onTable().iPressRow(0);
            Then.onTheHeaderObjectPage.iSeeThisPage();

        });

        opaTest("Teardown", function (Given, When, Then) { 
            // Cleanup
            Given.iTearDownMyApp();
        });
    }

    runner.run([journey]);
});
sap.ui.define(
  [
    "sap/m/MessageToast",
    "sap/m/library",
    "sap/m/Dialog",
    "sap/m/Button",
    "sap/m/Label",
    "sap/m/RadioButton",
    "sap/m/RadioButtonGroup",
    "sap/m/VBox",
    "sap/ui/unified/FileUploader",
    "sap/m/MessageBox"
  ],
  function (MessageToast, MobileLibrary, Dialog, Button, Label,
            RadioButton, RadioButtonGroup, VBox, FileUploader, MessageBox) {
    "use strict";

    var ROW_DELIMITER = "##NL##";

    // Backend sends the batch id from a RAW16 UUID, which renders as 32 hex
    // chars with no hyphens (e.g. "3F2504E0..."). Edm.Guid filtering needs the
    // canonical dashed 8-4-4-4-12 form. Convert; pass anything else through.
    function _formatGuid(sValue) {
      var sHex = (sValue || "").replace(/-/g, "").toLowerCase();
      if (sHex.length !== 32 || /[^0-9a-f]/.test(sHex)) {
        return sValue;
      }
      return sHex.slice(0, 8) + "-" + sHex.slice(8, 12) + "-" +
             sHex.slice(12, 16) + "-" + sHex.slice(16, 20) + "-" + sHex.slice(20);
    }

    function _loadSheetJS() {
      return new Promise(function (resolve, reject) {
        if (window.XLSX) {
          resolve();
          return;
        }
        var oScript = document.createElement("script");
        oScript.src = "https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js";
        oScript.onload = resolve;
        oScript.onerror = function () {
          reject(new Error("Failed to load SheetJS library."));
        };
        document.head.appendChild(oScript);
      });
    }

    function _readFileAsDelimitedCSV(oFile) {
      return new Promise(function (resolve, reject) {
        var oReader = new FileReader();

        if (oFile.name.toLowerCase().endsWith(".csv")) {
          oReader.onload = function (oEvent) {
            var sCsv = oEvent.target.result;
            resolve(sCsv.replace(/\r\n/g, ROW_DELIMITER).replace(/\n/g, ROW_DELIMITER));
          };
          oReader.onerror = reject;
          oReader.readAsText(oFile);

        } else {
          _loadSheetJS().then(function () {
            oReader.onload = function (oEvent) {
              try {
                var oWorkbook = window.XLSX.read(oEvent.target.result, { type: "array" });
                var sFirstSheet = oWorkbook.SheetNames[0];
                var sCsv = window.XLSX.utils.sheet_to_csv(oWorkbook.Sheets[sFirstSheet]);
                resolve(sCsv.replace(/\r\n/g, ROW_DELIMITER).replace(/\n/g, ROW_DELIMITER));
              } catch (oErr) {
                reject(new Error("Failed to parse Excel: " + oErr.message));
              }
            };
            oReader.onerror = reject;
            oReader.readAsArrayBuffer(oFile);
          }).catch(reject);
        }
      });
    }

    return {

      onPressTemplateDownload: function () {
        var oModel = this.editFlow.getView().getModel(),
          sUrl = oModel.getServiceUrl() + "Template(Enhancementid='FI-E-210')/Attachment";

        var oXhr = new XMLHttpRequest();
        oXhr.open("GET", sUrl, true);
        oXhr.responseType = "blob";
        oXhr.onload = function () {
          if (oXhr.status === 200) {
            var oLink = document.createElement("a");
            oLink.href = URL.createObjectURL(oXhr.response);
            oLink.download = "Post_Tax_Payables_Template.xlsx";
            document.body.appendChild(oLink);
            oLink.click();
            document.body.removeChild(oLink);
            URL.revokeObjectURL(oLink.href);
          } else {
            MessageToast.show("Template download failed");
          }
        };
        oXhr.onerror = function () { MessageToast.show("Template download failed"); };
        oXhr.send();
      },

      onPressUploadExcel: function () {
        var oExtensionAPI = this,
          oView = this.editFlow.getView(),
          oModel = oView.getModel();

        var oFileUploader = new FileUploader({
          width: "100%",
          fileType: ["csv", "xlsx"],
          placeholder: "Choose a CSV or Excel file...",
          typeMissmatch: function () {
            MessageToast.show("Please select a .csv or .xlsx file");
          }
        });

        var oRadioGroup = new RadioButtonGroup({
          columns: 2,
          buttons: [
            new RadioButton({ text: "Simulation", selected: true }),
            new RadioButton({ text: "Real Run" })
          ]
        });

        var oDialog = new Dialog({
          title: "Upload Post Tax Payables",
          contentWidth: "480px",
          content: [
            new VBox({
              items: [
                new Label({ text: "Select File", design: "Bold" }).addStyleClass("sapUiSmallMarginTop"),
                oFileUploader,
                new Label({ text: "Processing Mode", design: "Bold" }).addStyleClass("sapUiMediumMarginTop"),
                oRadioGroup
              ]
            }).addStyleClass("sapUiSmallMarginBeginEnd")
          ],
          beginButton: new Button({
            text: "Upload",
            type: "Emphasized",
            press: function () {
              var oDomRef = oFileUploader.getDomRef();
              var oFileInput = oDomRef ? oDomRef.querySelector("input[type='file']") : null;
              var oFile = oFileInput && oFileInput.files[0];

              if (!oFile) {
                MessageToast.show("Please select a file first");
                return;
              }

              var sRunMode = oRadioGroup.getSelectedIndex() === 0 ? "S" : "R";

              oDialog.close();
              oView.setBusy(true);

              _readFileAsDelimitedCSV(oFile).then(function (sContent) {

                var oAction = oModel.bindContext(
                  "/Header/com.sap.gateway.srvd.zui_fi_e_210_srv.v0001.uploadExcel(...)"
                );
                oAction.setParameter("file_content", sContent);
                oAction.setParameter("file_name", oFile.name);
                oAction.setParameter("run_mode", sRunMode);

                return oAction.execute();

              }).then(function () {
                oView.setBusy(false);

                MessageToast.show(
                  sRunMode === "S"
                    ? "Simulation completed — review the results"
                    : "Processing completed — check status column"
                );

                // The backend returns the upload's batch id as a "BATCH:<uuid>"
                // message. Extract it, then hide that technical message so it
                // does not clutter the message popover.
                var oMessageManager = sap.ui.getCore().getMessageManager();
                var aMessages = oMessageManager.getMessageModel().getData();
                var sBatchUuid = "";
                var aTechnical = [];
                aMessages.forEach(function (oMsg) {
                  var sText = oMsg.getMessage ? oMsg.getMessage() : oMsg.message;
                  if (sText && sText.indexOf("BATCH:") === 0) {
                    sBatchUuid = _formatGuid(sText.slice(6).trim());
                    aTechnical.push(oMsg);
                  }
                });
                if (aTechnical.length) {
                  oMessageManager.removeMessages(aTechnical);
                }

                var oFilterBar = oView.findAggregatedObjects(true, function (oCtrl) {
                  return oCtrl.isA && oCtrl.isA("sap.ui.mdc.FilterBar");
                })[0] || null;
                var oTable = oView.findAggregatedObjects(true, function (oCtrl) {
                  return oCtrl.isA && oCtrl.isA("sap.ui.mdc.Table");
                })[0] || null;

                // Apply the search, then force a server read so the table can
                // never show a stale (cached) page for the previous upload.
                var fnRefresh = function () {
                  if (oFilterBar) { oFilterBar.triggerSearch(); }
                  var oRowBinding = oTable && oTable.getRowBinding && oTable.getRowBinding();
                  if (oRowBinding && oRowBinding.refresh) { oRowBinding.refresh(); }
                };

                if (sBatchUuid) {
                  // Clear first, THEN set — otherwise setFilterValues accumulates
                  // conditions across uploads (uuid1 OR uuid2 …) and the previous
                  // batch's rows keep showing.
                  Promise.resolve(oExtensionAPI.setFilterValues("BatchUuid", []))
                    .then(function () {
                      return oExtensionAPI.setFilterValues("BatchUuid", "EQ", sBatchUuid);
                    })
                    .then(fnRefresh)
                    .catch(function (oErr) {
                      // Reaching here means BatchUuid is not a filterable field in
                      // the service — surface it instead of silently showing all.
                      /* eslint-disable-next-line no-console */
                      console.error("BatchUuid filter failed:", oErr);
                      MessageToast.show("Uploaded, but could not filter to this batch — check BatchUuid is filterable in the CDS.");
                      fnRefresh();
                    });
                } else {
                  fnRefresh();
                }

              }).catch(function (oError) {
                oView.setBusy(false);
                MessageBox.error(oError.message || "Upload failed");
              });
            }
          }),
          endButton: new Button({
            text: "Cancel",
            press: function () { oDialog.close(); }
          }),
          afterClose: function () { oDialog.destroy(); }
        });

        oView.addDependent(oDialog);
        oDialog.open();
      }
    };
  }
);

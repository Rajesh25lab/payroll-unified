import React, { useState } from 'react';
import { Upload, FileText, CheckCircle, AlertCircle, Download } from 'lucide-react';
import Papa from 'papaparse';
import { useAuth } from '../contexts/AuthContext';

const PayrollUpload = ({ showErrors }) => {
  const { token, apiUrl } = useAuth();
  const [uploadType, setUploadType] = useState('monthly');
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadedData, setUploadedData] = useState(null);
  const [generatedFiles, setGeneratedFiles] = useState(null);

  const handleFileSelect = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      setFile(selectedFile);
      setUploadedData(null);
      setGeneratedFiles(null);
    }
  };

  const handleUpload = async () => {
    if (!file) {
      showErrors(['Please select a file'], 'No file selected');
      return;
    }

    setUploading(true);

    try {
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: async (results) => {
          if (results.data.length === 0) {
            showErrors(['File is empty'], 'Upload Error');
            setUploading(false);
            return;
          }

          // Flexible field mapping - handles various column name formats
          const fieldMapping = {
            employee_id: ['employee_id', 'empid', 'emp_id', 'id', 'eid'],
            employee_name: ['employee_name', 'name', 'empname', 'emp_name', 'full_name'],
            email: ['email', 'emailaddress', 'email_address', 'mail'],
            account_number: ['account_number', 'accountnumber', 'account', 'acc_no', 'acctno', 'bank_account'],
            amount: ['amount', 'salary', 'pay', 'payment', 'amt'],
            ifsc_code: ['ifsc_code', 'ifsc', 'ifsccode', 'ifsc_code'],
            department: ['department', 'dept', 'division']
          };

          // Helper function to find column value
          const getColumnValue = (row, fieldKey) => {
            const possibleNames = fieldMapping[fieldKey] || [fieldKey];
            for (const name of possibleNames) {
              const key = Object.keys(row).find(k => k.toLowerCase() === name.toLowerCase());
              if (key && row[key]) return row[key];
            }
            return '';
          };

          // Validate required fields exist
          const firstRow = results.data[0];
          const hasEmployee = Object.keys(firstRow).some(k => 
            fieldMapping.employee_id.some(f => k.toLowerCase().includes(f.toLowerCase()))
          );
          const hasName = Object.keys(firstRow).some(k => 
            fieldMapping.employee_name.some(f => k.toLowerCase().includes(f.toLowerCase()))
          );
          const hasEmail = Object.keys(firstRow).some(k => 
            fieldMapping.email.some(f => k.toLowerCase().includes(f.toLowerCase()))
          );
          const hasAccount = Object.keys(firstRow).some(k => 
            fieldMapping.account_number.some(f => k.toLowerCase().includes(f.toLowerCase()))
          );
          const hasAmount = Object.keys(firstRow).some(k => 
            fieldMapping.amount.some(f => k.toLowerCase().includes(f.toLowerCase()))
          );

          if (!hasEmployee || !hasName || !hasEmail || !hasAccount || !hasAmount) {
            const missing = [];
            if (!hasEmployee) missing.push('employee_id (empid, emp_id, id)');
            if (!hasName) missing.push('employee_name (name, empname)');
            if (!hasEmail) missing.push('email (emailaddress)');
            if (!hasAccount) missing.push('account_number (accountnumber, acc_no)');
            if (!hasAmount) missing.push('amount (salary, pay)');
            
            showErrors(
              [`Missing required fields: ${missing.join(', ')}`],
              'CSV Format Error'
            );
            setUploading(false);
            return;
          }

          // Process the data with flexible mapping
          const processedData = results.data.map((row, index) => ({
            employee_id: getColumnValue(row, 'employee_id'),
            employee_name: getColumnValue(row, 'employee_name'),
            email: getColumnValue(row, 'email'),
            account_number: getColumnValue(row, 'account_number'),
            ifsc_code: getColumnValue(row, 'ifsc_code') || 'KKBK0000001',
            amount: parseFloat(getColumnValue(row, 'amount')) || 0,
            department: getColumnValue(row, 'department') || 'HR'
          }));

          // Save to database via API
          try {
            const response = await fetch(`${apiUrl}/batch/create`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
              },
              body: JSON.stringify({
                name: `${uploadType} - ${new Date().toLocaleDateString()}`,
                month: new Date().getMonth() + 1,
                year: new Date().getFullYear(),
                type: uploadType,
                totalEmployees: processedData.length,
                totalAmount: processedData.reduce((sum, p) => sum + p.amount, 0),
                payments: processedData
              })
            });

            if (!response.ok) {
              const errorData = await response.json();
              showErrors([errorData.error || 'Failed to save batch'], 'API Error');
              setUploading(false);
              return;
            }

            const batchData = await response.json();

            setUploadedData({
              id: batchData.id,
              type: uploadType,
              date: new Date().toISOString(),
              totalRecords: processedData.length,
              totalAmount: processedData.reduce((sum, p) => sum + p.amount, 0),
              payments: processedData
            });

            setUploading(false);
          } catch (apiError) {
            showErrors([apiError.message], 'API Error');
            setUploading(false);
          }
        },
        error: (error) => {
          showErrors([error.message], 'Parse Error');
          setUploading(false);
        }
      });
    } catch (error) {
      showErrors([error.message], 'Upload Error');
      setUploading(false);
    }
  };

  const generateBankFile = () => {
    if (!uploadedData) return;

    let content = `PAYROLL BATCH - ${uploadedData.type.toUpperCase()}\n`;
    content += `Generated: ${new Date().toISOString()}\n`;
    content += `Total Records: ${uploadedData.totalRecords}\n`;
    content += `Total Amount: ₹${uploadedData.totalAmount.toFixed(2)}\n`;
    content += `${'='.repeat(200)}\n\n`;

    const headers = [
      'Sr.No', 'Employee ID', 'Name', 'Bank Name', 'Account Number', 'IFSC Code',
      'Amount', 'Currency', 'Transaction Type', 'Beneficiary Name', 'Beneficiary Address',
      'City', 'State', 'PIN Code', 'Email', 'Mobile', 'Reference Number', 'Narration',
      'Remarks', 'Department', 'Cost Center', 'Payment Date', 'Status', 'Timestamp'
    ];

    content += headers.join('\t') + '\n';
    content += `${'-'.repeat(200)}\n`;

    uploadedData.payments.forEach((payment, index) => {
      const row = [
        (index + 1).toString(),
        payment.employee_id,
        payment.employee_name,
        'KOTAK MAHINDRA',
        payment.account_number,
        payment.ifsc_code,
        payment.amount.toFixed(2),
        'INR',
        'NEFT',
        payment.employee_name,
        'Address',
        'City',
        'State',
        'PIN',
        payment.email,
        '9876543210',
        `REF-${uploadedData.id}-${index + 1}`,
        `${uploadedData.type} Payroll`,
        'Processed',
        payment.department,
        'PAYROLL',
        new Date().toISOString().split('T')[0],
        'PENDING',
        new Date().toISOString()
      ];

      content += row.join('\t') + '\n';
    });

    return {
      filename: `BANK_${uploadedData.type}_${Date.now()}.txt`,
      content: content
    };
  };

  const generateTallyFile = () => {
    if (!uploadedData) return;

    let content = `<?xml version="1.0" encoding="UTF-8"?>\n`;
    content += `<TALLY>\n`;
    content += `  <ENVELOPE>\n`;
    content += `    <HEADER>\n`;
    content += `      <TALLYREQUEST>ImportData</TALLYREQUEST>\n`;
    content += `    </HEADER>\n`;
    content += `    <BODY>\n`;
    content += `      <IMPORTDATA>\n`;
    content += `        <REQUESTDESC>\n`;
    content += `          <REPORTNAME>Journal</REPORTNAME>\n`;
    content += `          <STATICVARIABLES>\n`;
    content += `            <SVCURRENTCOMPANY>Company Name</SVCURRENTCOMPANY>\n`;
    content += `          </STATICVARIABLES>\n`;
    content += `        </REQUESTDESC>\n`;
    content += `        <RESPONSE>\n`;
    content += `          <VOUCHER>\n`;
    content += `            <DATE>${new Date().toISOString().split('T')[0]}</DATE>\n`;
    content += `            <VOUCHERTYPENAME>Journal</VOUCHERTYPENAME>\n`;
    content += `            <REFERENCE>PAYROLL-${uploadedData.type}-${uploadedData.id}</REFERENCE>\n`;
    content += `            <NARRATION>${uploadedData.type.charAt(0).toUpperCase() + uploadedData.type.slice(1)} Salary Payment</NARRATION>\n`;
    content += `            <ALLLEDGERENTRIES>\n`;
    content += `              <LEDGERENTRYTOTAL>\n`;
    content += `                <LEDGERNAME>Salary Expense</LEDGERNAME>\n`;
    content += `                <AMOUNT>${uploadedData.totalAmount.toFixed(2)}</AMOUNT>\n`;
    content += `                <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>\n`;
    content += `              </LEDGERENTRYTOTAL>\n`;
    content += `              <LEDGERENTRYTOTAL>\n`;
    content += `                <LEDGERNAME>Bank Account</LEDGERNAME>\n`;
    content += `                <AMOUNT>-${uploadedData.totalAmount.toFixed(2)}</AMOUNT>\n`;
    content += `                <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>\n`;
    content += `              </LEDGERENTRYTOTAL>\n`;
    content += `            </ALLLEDGERENTRIES>\n`;
    content += `          </VOUCHER>\n`;
    content += `        </RESPONSE>\n`;
    content += `      </IMPORTDATA>\n`;
    content += `    </BODY>\n`;
    content += `  </ENVELOPE>\n`;
    content += `</TALLY>\n`;

    return {
      filename: `TALLY_${uploadedData.type}_${Date.now()}.xml`,
      content: content
    };
  };

  const handleGenerateFiles = () => {
    const bankFile = generateBankFile();
    const tallyFile = generateTallyFile();

    setGeneratedFiles({
      bank: bankFile,
      tally: tallyFile
    });
  };

  const downloadFile = (filename, content) => {
    const element = document.createElement('a');
    element.setAttribute('href', 'data:text/plain;charset=utf-8,' + encodeURIComponent(content));
    element.setAttribute('download', filename);
    element.style.display = 'none';
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  return (
    <div className="space-y-6">
      {/* Upload Section */}
      <div className="bg-white rounded-lg shadow-lg p-6">
        <h2 className="text-2xl font-bold text-gray-800 mb-6">Payroll File Upload</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Upload Type Selection */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-3">Upload Type</label>
            <div className="space-y-2">
              <label className="flex items-center p-3 border rounded-lg cursor-pointer hover:bg-blue-50">
                <input
                  type="radio"
                  name="uploadType"
                  value="monthly"
                  checked={uploadType === 'monthly'}
                  onChange={(e) => setUploadType(e.target.value)}
                  className="w-4 h-4"
                />
                <span className="ml-3">Monthly Payroll</span>
              </label>
              <label className="flex items-center p-3 border rounded-lg cursor-pointer hover:bg-blue-50">
                <input
                  type="radio"
                  name="uploadType"
                  value="weekly"
                  checked={uploadType === 'weekly'}
                  onChange={(e) => setUploadType(e.target.value)}
                  className="w-4 h-4"
                />
                <span className="ml-3">Weekly Payroll</span>
              </label>
            </div>
          </div>

          {/* File Upload */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-3">Select CSV File</label>
            <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-blue-500 cursor-pointer">
              <input
                type="file"
                accept=".csv"
                onChange={handleFileSelect}
                className="hidden"
                id="fileInput"
              />
              <label htmlFor="fileInput" className="cursor-pointer">
                <Upload className="mx-auto mb-2 text-gray-400" size={32} />
                <p className="text-gray-600">
                  {file ? file.name : 'Click to select or drag CSV file'}
                </p>
                <p className="text-xs text-gray-500 mt-2">CSV format required</p>
              </label>
            </div>
          </div>
        </div>

        {/* Upload Button */}
        <button
          onClick={handleUpload}
          disabled={!file || uploading}
          className="mt-6 w-full flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed font-semibold"
        >
          <Upload size={20} />
          {uploading ? 'Processing & Saving to Database...' : 'Upload & Process'}
        </button>
      </div>

      {/* Upload Success */}
      {uploadedData && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-6">
          <div className="flex items-start gap-4">
            <CheckCircle className="text-green-600 flex-shrink-0 mt-1" size={24} />
            <div className="flex-1">
              <h3 className="text-lg font-semibold text-green-900 mb-2">✅ Saved to Database!</h3>
              <p className="text-sm text-green-700 mb-4">Data is now permanently stored and accessible from any browser.</p>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
                <div>
                  <p className="text-sm text-green-700">Type</p>
                  <p className="text-lg font-bold text-green-900">{uploadedData.type.toUpperCase()}</p>
                </div>
                <div>
                  <p className="text-sm text-green-700">Records</p>
                  <p className="text-lg font-bold text-green-900">{uploadedData.totalRecords}</p>
                </div>
                <div>
                  <p className="text-sm text-green-700">Amount</p>
                  <p className="text-lg font-bold text-green-900">₹{uploadedData.totalAmount.toFixed(2)}</p>
                </div>
                <div>
                  <p className="text-sm text-green-700">Batch ID</p>
                  <p className="text-lg font-bold text-green-900">#{uploadedData.id}</p>
                </div>
              </div>

              {/* Generate Files Button */}
              <button
                onClick={handleGenerateFiles}
                className="mt-6 flex items-center gap-2 px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 font-semibold"
              >
                <FileText size={20} />
                Generate Bank & Tally Files
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Generated Files */}
      {generatedFiles && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
          <h3 className="text-lg font-semibold text-blue-900 mb-4">Generated Files</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Bank File */}
            <div className="bg-white p-4 rounded-lg border border-blue-200">
              <div className="flex items-center gap-2 mb-3">
                <FileText className="text-blue-600" size={20} />
                <h4 className="font-semibold text-gray-800">Bank File (Kotak)</h4>
              </div>
              <p className="text-sm text-gray-600 mb-3">
                {generatedFiles.bank.filename}
              </p>
              <button
                onClick={() => downloadFile(generatedFiles.bank.filename, generatedFiles.bank.content)}
                className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-semibold"
              >
                <Download size={18} />
                Download
              </button>
            </div>

            {/* Tally File */}
            <div className="bg-white p-4 rounded-lg border border-blue-200">
              <div className="flex items-center gap-2 mb-3">
                <FileText className="text-green-600" size={20} />
                <h4 className="font-semibold text-gray-800">Tally File (XML)</h4>
              </div>
              <p className="text-sm text-gray-600 mb-3">
                {generatedFiles.tally.filename}
              </p>
              <button
                onClick={() => downloadFile(generatedFiles.tally.filename, generatedFiles.tally.content)}
                className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 font-semibold"
              >
                <Download size={18} />
                Download
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payment Details Table */}
      {uploadedData && (
        <div className="bg-white rounded-lg shadow-lg p-6 overflow-x-auto">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">Payment Details (Saved to Database)</h3>
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-100 border-b">
                <th className="px-4 py-2 text-left">Sr.No</th>
                <th className="px-4 py-2 text-left">Employee ID</th>
                <th className="px-4 py-2 text-left">Name</th>
                <th className="px-4 py-2 text-left">Account</th>
                <th className="px-4 py-2 text-left">Amount</th>
                <th className="px-4 py-2 text-left">Department</th>
              </tr>
            </thead>
            <tbody>
              {uploadedData.payments.slice(0, 10).map((payment, index) => (
                <tr key={index} className="border-b hover:bg-gray-50">
                  <td className="px-4 py-2">{index + 1}</td>
                  <td className="px-4 py-2">{payment.employee_id}</td>
                  <td className="px-4 py-2">{payment.employee_name}</td>
                  <td className="px-4 py-2 font-mono text-xs">{payment.account_number}</td>
                  <td className="px-4 py-2 font-semibold">₹{payment.amount.toFixed(2)}</td>
                  <td className="px-4 py-2">{payment.department}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {uploadedData.payments.length > 10 && (
            <p className="text-sm text-gray-600 mt-4">
              ... and {uploadedData.payments.length - 10} more records saved to database
            </p>
          )}
        </div>
      )}

      {/* CSV Template Download */}
      <div className="bg-gray-50 border border-gray-200 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-gray-800 mb-4">Need a Template?</h3>
        <p className="text-gray-600 mb-4">
          Download a sample CSV template with required columns
        </p>
        <button
          onClick={() => {
            const template = `employee_id,employee_name,email,account_number,ifsc_code,amount,department
E001,John Doe,john@example.com,123456789012,KKBK0000001,50000,HR
E002,Jane Smith,jane@example.com,123456789013,KKBK0000001,55000,Finance
E003,Bob Johnson,bob@example.com,123456789014,KKBK0000001,48000,IT`;
            downloadFile('payroll_template.csv', template);
          }}
          className="flex items-center gap-2 px-6 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 font-semibold"
        >
          <Download size={20} />
          Download CSV Template
        </button>
      </div>
    </div>
  );
};

export default PayrollUpload;

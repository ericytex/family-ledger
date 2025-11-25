import { Transaction, getTransactions, getSummary, getCategoryBreakdown, Budget, getBudgets, getAllBudgetStatuses } from "./supabase";

export async function exportToCSV() {
  const transactions = await getTransactions();
  const summary = await getSummary();
  const categoryBreakdown = await getCategoryBreakdown();
  const budgets = await getBudgets();
  const budgetStatuses = await getAllBudgetStatuses();

  // Create CSV content
  let csv = "Family Budget Tracker Export\n";
  csv += `Generated: ${new Date().toLocaleString()}\n\n`;

  // Summary
  csv += "SUMMARY\n";
  csv += "Total Income,Total Expenses,Remaining Balance\n";
  csv += `${summary.income},${summary.expenses},${summary.balance}\n\n`;

  // Transactions
  csv += "TRANSACTIONS\n";
  csv += "Date,Description,Category,Amount,Type\n";
  transactions.forEach((tx) => {
    csv += `${tx.date},"${tx.description.replace(/"/g, '""')}",${tx.category},${tx.amount},${tx.type}\n`;
  });
  csv += "\n";

  // Category Breakdown
  csv += "CATEGORY BREAKDOWN\n";
  csv += "Category,Amount\n";
  categoryBreakdown.forEach((item) => {
    csv += `${item.category},${item.amount}\n`;
  });
  csv += "\n";

  // Budgets
  csv += "BUDGETS\n";
  csv += "Category,Amount,Period Type,Start Date,End Date,Alert Threshold\n";
  budgets.forEach((budget) => {
    csv += `${budget.category},${budget.amount},${budget.period_type},${budget.period_start},${budget.period_end},${budget.alert_threshold}\n`;
  });
  csv += "\n";

  // Budget Statuses
  csv += "BUDGET STATUSES\n";
  csv += "Category,Budget Amount,Spent,Remaining,Percentage,Status\n";
  budgetStatuses.forEach((status) => {
    csv += `${status.budget.category},${status.budget.amount},${status.spent},${status.remaining},${status.percentage.toFixed(2)},${status.status}\n`;
  });

  // Create blob and download
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.setAttribute("href", url);
  link.setAttribute("download", `budget-export-${new Date().toISOString().split("T")[0]}.csv`);
  link.style.visibility = "hidden";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function exportToPDF() {
  // For PDF export, we'll use a simple HTML to PDF approach
  // In production, you might want to use a library like jsPDF or pdfmake
  const transactions = await getTransactions();
  const summary = await getSummary();
  const categoryBreakdown = await getCategoryBreakdown();
  const budgets = await getBudgets();
  const budgetStatuses = await getAllBudgetStatuses();

  const formatCurrency = (amount: number) => {
    return `UGX ${amount.toLocaleString("en-US")}`;
  };

  // Create HTML content
  let html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>Family Budget Tracker Export</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 20px; }
        h1 { color: #333; border-bottom: 2px solid #333; padding-bottom: 10px; }
        h2 { color: #555; margin-top: 30px; border-bottom: 1px solid #ddd; padding-bottom: 5px; }
        table { width: 100%; border-collapse: collapse; margin: 20px 0; }
        th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
        th { background-color: #f2f2f2; font-weight: bold; }
        tr:nth-child(even) { background-color: #f9f9f9; }
        .summary { display: flex; gap: 20px; margin: 20px 0; }
        .summary-item { flex: 1; padding: 15px; background-color: #f5f5f5; border-radius: 5px; }
        .summary-item h3 { margin: 0 0 10px 0; color: #666; }
        .summary-item p { margin: 0; font-size: 24px; font-weight: bold; color: #333; }
        .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #ddd; color: #666; font-size: 12px; }
      </style>
    </head>
    <body>
      <h1>Family Budget Tracker Export</h1>
      <p>Generated: ${new Date().toLocaleString()}</p>

      <div class="summary">
        <div class="summary-item">
          <h3>Total Income</h3>
          <p>${formatCurrency(summary.income)}</p>
        </div>
        <div class="summary-item">
          <h3>Total Expenses</h3>
          <p>${formatCurrency(summary.expenses)}</p>
        </div>
        <div class="summary-item">
          <h3>Remaining Balance</h3>
          <p>${formatCurrency(summary.balance)}</p>
        </div>
      </div>

      <h2>Transactions (${transactions.length})</h2>
      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Description</th>
            <th>Category</th>
            <th>Amount</th>
            <th>Type</th>
          </tr>
        </thead>
        <tbody>
          ${transactions.map((tx) => `
            <tr>
              <td>${new Date(tx.date).toLocaleDateString()}</td>
              <td>${tx.description}</td>
              <td>${tx.category}</td>
              <td>${formatCurrency(tx.amount)}</td>
              <td>${tx.type}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>

      <h2>Category Breakdown</h2>
      <table>
        <thead>
          <tr>
            <th>Category</th>
            <th>Amount</th>
          </tr>
        </thead>
        <tbody>
          ${categoryBreakdown.map((item) => `
            <tr>
              <td>${item.category}</td>
              <td>${formatCurrency(item.amount)}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>

      ${budgets.length > 0 ? `
        <h2>Budgets (${budgets.length})</h2>
        <table>
          <thead>
            <tr>
              <th>Category</th>
              <th>Amount</th>
              <th>Period Type</th>
              <th>Start Date</th>
              <th>End Date</th>
              <th>Alert Threshold</th>
            </tr>
          </thead>
          <tbody>
            ${budgets.map((budget) => `
              <tr>
                <td>${budget.category}</td>
                <td>${formatCurrency(budget.amount)}</td>
                <td>${budget.period_type}</td>
                <td>${new Date(budget.period_start).toLocaleDateString()}</td>
                <td>${new Date(budget.period_end).toLocaleDateString()}</td>
                <td>${budget.alert_threshold}%</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      ` : ""}

      ${budgetStatuses.length > 0 ? `
        <h2>Budget Statuses</h2>
        <table>
          <thead>
            <tr>
              <th>Category</th>
              <th>Budget Amount</th>
              <th>Spent</th>
              <th>Remaining</th>
              <th>Percentage</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${budgetStatuses.map((status) => `
              <tr>
                <td>${status.budget.category}</td>
                <td>${formatCurrency(status.budget.amount)}</td>
                <td>${formatCurrency(status.spent)}</td>
                <td>${formatCurrency(status.remaining)}</td>
                <td>${status.percentage.toFixed(1)}%</td>
                <td>${status.status}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      ` : ""}

      <div class="footer">
        <p>This report was generated by Family Budget Tracker</p>
      </div>
    </body>
    </html>
  `;

  // Open in new window for printing/saving as PDF
  const printWindow = window.open("", "_blank");
  if (printWindow) {
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.focus();
    // Wait a bit for content to load, then trigger print dialog
    setTimeout(() => {
      printWindow.print();
    }, 250);
  }
}


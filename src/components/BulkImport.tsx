import { useState, useRef } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Upload, FileSpreadsheet, CheckCircle2, XCircle, AlertCircle, ChevronDown } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { addTransaction, Transaction } from "@/lib/supabase";
import { useQueryClient } from "@tanstack/react-query";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";

interface BulkImportProps {
  selectedProjectId?: string | null;
  onImportComplete?: () => void;
}

interface CSVRow {
  category: string;
  description: string;
  amount: string;
  date?: string;
}

export function BulkImport({ selectedProjectId, onImportComplete }: BulkImportProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [results, setResults] = useState<{
    success: number;
    failed: number;
    errors: string[];
  } | null>(null);

  const parseCSV = (text: string): CSVRow[] => {
    const lines = text.split('\n').filter(line => line.trim());
    if (lines.length < 2) return [];

    // Parse header to find column indices
    const header = lines[0].toLowerCase();
    const headerCols = header.split(',').map(col => col.trim().replace(/^"|"$/g, ''));
    
    const categoryIdx = headerCols.findIndex(col => col.includes('category'));
    const descriptionIdx = headerCols.findIndex(col => col.includes('description') || col.includes('expense'));
    const budgetedIdx = headerCols.findIndex(col => col.includes('budgeted'));
    const actualIdx = headerCols.findIndex(col => col.includes('actual'));
    const dateIdx = headerCols.findIndex(col => col.includes('date'));

    // Skip header row and parse data
    const rows: CSVRow[] = [];
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line || line.toLowerCase().includes('total')) continue;

      // Handle CSV parsing - split by comma, handling quoted values
      const columns: string[] = [];
      let current = '';
      let inQuotes = false;
      
      for (let j = 0; j < line.length; j++) {
        const char = line[j];
        if (char === '"') {
          inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
          columns.push(current.trim());
          current = '';
        } else {
          current += char;
        }
      }
      columns.push(current.trim()); // Add last column

      if (columns.length < 2) continue;

      const category = categoryIdx >= 0 ? columns[categoryIdx] || '' : columns[0] || '';
      const description = descriptionIdx >= 0 ? columns[descriptionIdx] || '' : columns[1] || '';
      
      // Prefer "Actual" column, fallback to "Budgeted" if actual is empty
      let amountStr = '';
      if (actualIdx >= 0 && columns[actualIdx]) {
        amountStr = columns[actualIdx];
      } else if (budgetedIdx >= 0 && columns[budgetedIdx]) {
        amountStr = columns[budgetedIdx];
      } else if (columns.length > 2) {
        // Fallback to third column
        amountStr = columns[2] || columns[3] || '';
      }

      const date = dateIdx >= 0 ? columns[dateIdx] : new Date().toISOString().split('T')[0];

      // Skip empty rows or totals
      if (!category || !description || category.toLowerCase() === 'total' || description.toLowerCase() === 'total') continue;

      // Parse amount - remove commas, spaces, and non-numeric characters except decimal point
      const cleanAmount = amountStr.replace(/,/g, '').replace(/\s/g, '').replace(/[^\d.-]/g, '');
      const amount = parseFloat(cleanAmount);
      
      if (isNaN(amount) || amount <= 0) {
        console.warn(`Skipping row with invalid amount: ${description} - ${amountStr}`);
        continue;
      }

      rows.push({
        category: category.trim(),
        description: description.trim(),
        amount: amount.toString(),
        date: date || new Date().toISOString().split('T')[0],
      });
    }

    return rows;
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith('.csv')) {
      toast({
        title: "Invalid file",
        description: "Please upload a CSV file.",
        variant: "destructive",
      });
      return;
    }

    setIsProcessing(true);
    setProgress(0);
    setResults(null);

    try {
      const text = await file.text();
      const rows = parseCSV(text);

      if (rows.length === 0) {
        toast({
          title: "No data found",
          description: "The CSV file appears to be empty or invalid.",
          variant: "destructive",
        });
        setIsProcessing(false);
        return;
      }

      let successCount = 0;
      let failedCount = 0;
      const errors: string[] = [];

      // Process transactions in batches
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        setProgress(((i + 1) / rows.length) * 100);

        try {
          await addTransaction({
            description: row.description,
            amount: parseFloat(row.amount),
            category: row.category,
            type: "expense",
            date: row.date || new Date().toISOString().split('T')[0],
            project_id: selectedProjectId || null,
          });
          successCount++;
        } catch (error: any) {
          failedCount++;
          errors.push(`${row.description}: ${error.message || 'Failed to import'}`);
          console.error(`Failed to import ${row.description}:`, error);
        }

        // Small delay to avoid overwhelming the database
        if (i < rows.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 50));
        }
      }

      setResults({
        success: successCount,
        failed: failedCount,
        errors: errors.slice(0, 10), // Show first 10 errors
      });

      // Refresh data
      await Promise.all([
        queryClient.refetchQueries({ queryKey: ["transactions"] }),
        queryClient.refetchQueries({ queryKey: ["summary"] }),
        queryClient.refetchQueries({ queryKey: ["categoryBreakdown"] }),
      ]);

      toast({
        title: "Import complete",
        description: `Successfully imported ${successCount} transaction${successCount !== 1 ? 's' : ''}. ${failedCount > 0 ? `${failedCount} failed.` : ''}`,
      });

      onImportComplete?.();

      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (error: any) {
      toast({
        title: "Import failed",
        description: error.message || "Failed to process CSV file.",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
      setProgress(0);
    }
  };

  const downloadTemplate = () => {
    const template = `Category,Description,Budgeted (UGX),Actual (UGX),Date
Tithes & Donations,Tithe,860000,,
Family Support,Jennifer,400000,,
Education,School Fees,1150000,,
Transport,Fuel,800000,,
Groceries,Milk,200000,,
Utilities,Water,110000,,
`;
    
    const blob = new Blob([template], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'transaction_template.csv';
    a.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <Card className="p-4 sm:p-6">
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <CollapsibleTrigger asChild>
          <Button
            variant="ghost"
            className="w-full justify-between p-0 h-auto hover:bg-transparent mb-4"
          >
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-primary" />
              <h3 className="text-base sm:text-lg font-semibold text-foreground">Bulk Import Transactions</h3>
            </div>
            <ChevronDown
              className={cn(
                "h-4 w-4 text-muted-foreground transition-transform duration-200",
                isOpen && "transform rotate-180"
              )}
            />
          </Button>
        </CollapsibleTrigger>

        <CollapsibleContent className="space-y-4">
        <div>
          <Label htmlFor="csv-upload" className="text-sm font-medium text-foreground mb-2 block">
            Upload CSV File
          </Label>
          <div className="flex gap-2">
            <input
              ref={fileInputRef}
              id="csv-upload"
              type="file"
              accept=".csv"
              onChange={handleFileUpload}
              disabled={isProcessing}
              className="hidden"
            />
            <Button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isProcessing}
              className="flex-1"
            >
              <Upload className="h-4 w-4 mr-2" />
              {isProcessing ? "Processing..." : "Choose CSV File"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={downloadTemplate}
              disabled={isProcessing}
            >
              Download Template
            </Button>
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            CSV format: Category, Description, Budgeted (UGX), Actual (UGX), Date (optional)
          </p>
        </div>

        {isProcessing && (
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Processing transactions...</span>
              <span className="text-muted-foreground">{Math.round(progress)}%</span>
            </div>
            <Progress value={progress} />
          </div>
        )}

        {results && (
          <Alert>
            <div className="flex items-start gap-2">
              {results.failed === 0 ? (
                <CheckCircle2 className="h-4 w-4 text-success mt-0.5" />
              ) : (
                <AlertCircle className="h-4 w-4 text-warning mt-0.5" />
              )}
              <div className="flex-1">
                <AlertTitle>
                  Import Results: {results.success} successful, {results.failed} failed
                </AlertTitle>
                {results.errors.length > 0 && (
                  <AlertDescription className="mt-2">
                    <div className="text-xs space-y-1">
                      <strong>Errors:</strong>
                      <ul className="list-disc list-inside space-y-1">
                        {results.errors.map((error, idx) => (
                          <li key={idx} className="text-muted-foreground">{error}</li>
                        ))}
                      </ul>
                      {results.errors.length >= 10 && (
                        <p className="text-muted-foreground italic">
                          ... and {results.failed - 10} more errors
                        </p>
                      )}
                    </div>
                  </AlertDescription>
                )}
              </div>
            </div>
          </Alert>
        )}

        <div className="text-xs text-muted-foreground space-y-1">
          <p><strong>CSV Format:</strong></p>
          <ul className="list-disc list-inside space-y-1 ml-2">
            <li>First row should be headers: Category, Description, Budgeted (UGX), Actual (UGX), Date</li>
            <li>Date is optional - defaults to today if not provided</li>
            <li>Use "Actual (UGX)" column for transaction amounts</li>
            <li>All transactions will be imported as expenses</li>
            {selectedProjectId && (
              <li>Transactions will be added to the selected project</li>
            )}
          </ul>
        </div>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}


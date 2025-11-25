import { useState, useRef } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Upload, FileSpreadsheet, CheckCircle2, AlertCircle, ChevronDown } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { addBudget, Budget, EXPENSE_CATEGORIES } from "@/lib/supabase";
import { useQueryClient } from "@tanstack/react-query";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface BulkBudgetImportProps {
  selectedProjectId?: string | null;
  onImportComplete?: () => void;
}

interface BudgetCSVRow {
  category: string;
  amount: string;
  period_type?: string;
  period_start?: string;
  period_end?: string;
  alert_threshold?: string;
}

export function BulkBudgetImport({ selectedProjectId, onImportComplete }: BulkBudgetImportProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [defaultPeriodType, setDefaultPeriodType] = useState<"monthly" | "yearly">("monthly");
  const [defaultAlertThreshold, setDefaultAlertThreshold] = useState("80");
  const [results, setResults] = useState<{
    success: number;
    failed: number;
    errors: string[];
  } | null>(null);

  const getDefaultDates = (periodType: "monthly" | "yearly") => {
    const today = new Date();
    if (periodType === "monthly") {
      const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
      const endOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0);
      return {
        start: startOfMonth.toISOString().split("T")[0],
        end: endOfMonth.toISOString().split("T")[0],
      };
    } else {
      const startOfYear = new Date(today.getFullYear(), 0, 1);
      const endOfYear = new Date(today.getFullYear(), 11, 31);
      return {
        start: startOfYear.toISOString().split("T")[0],
        end: endOfYear.toISOString().split("T")[0],
      };
    }
  };

  const parseCSV = (text: string): BudgetCSVRow[] => {
    const lines = text.split('\n').filter(line => line.trim());
    if (lines.length < 2) return [];

    // Parse header to find column indices
    const header = lines[0].toLowerCase();
    const headerCols = header.split(',').map(col => col.trim().replace(/^"|"$/g, ''));
    
    const categoryIdx = headerCols.findIndex(col => col.includes('category'));
    const amountIdx = headerCols.findIndex(col => col.includes('amount') || col.includes('budgeted') || col.includes('budget'));
    const periodTypeIdx = headerCols.findIndex(col => col.includes('period') && col.includes('type'));
    const periodStartIdx = headerCols.findIndex(col => col.includes('start') || col.includes('period_start'));
    const periodEndIdx = headerCols.findIndex(col => col.includes('end') || col.includes('period_end'));
    const thresholdIdx = headerCols.findIndex(col => col.includes('threshold') || col.includes('alert'));

    // Skip header row and parse data
    const rows: BudgetCSVRow[] = [];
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
      const amountStr = amountIdx >= 0 ? columns[amountIdx] || '' : columns[1] || '';
      const periodType = periodTypeIdx >= 0 ? columns[periodTypeIdx]?.toLowerCase() : undefined;
      const periodStart = periodStartIdx >= 0 ? columns[periodStartIdx] : undefined;
      const periodEnd = periodEndIdx >= 0 ? columns[periodEndIdx] : undefined;
      const threshold = thresholdIdx >= 0 ? columns[thresholdIdx] : undefined;

      // Skip empty rows or totals
      if (!category || !amountStr || category.toLowerCase() === 'total' || amountStr.toLowerCase() === 'total') continue;

      // Parse amount - remove commas, spaces, and non-numeric characters except decimal point
      const cleanAmount = amountStr.replace(/,/g, '').replace(/\s/g, '').replace(/[^\d.-]/g, '');
      const amount = parseFloat(cleanAmount);
      
      if (isNaN(amount) || amount <= 0) {
        console.warn(`Skipping row with invalid amount: ${category} - ${amountStr}`);
        continue;
      }

      rows.push({
        category: category.trim(),
        amount: amount.toString(),
        period_type: periodType,
        period_start: periodStart,
        period_end: periodEnd,
        alert_threshold: threshold,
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
      const defaultDates = getDefaultDates(defaultPeriodType);

      // Process budgets in batches
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        setProgress(((i + 1) / rows.length) * 100);

        try {
          // Normalize category name for matching (case-insensitive, handle variations)
          const normalizeCategory = (cat: string): string => {
            const normalized = cat.trim();
            // Handle common variations
            const variations: Record<string, string> = {
              "tithes & donations": "Tithe & Donations",
              "tithes and donations": "Tithe & Donations",
              "tithe and donations": "Tithe & Donations",
            };
            
            const lower = normalized.toLowerCase();
            if (variations[lower]) {
              return variations[lower];
            }
            
            // Try exact match first (case-insensitive)
            const exactMatch = EXPENSE_CATEGORIES.find(
              c => c.toLowerCase() === lower
            );
            if (exactMatch) {
              return exactMatch;
            }
            
            // Return original if no match found
            return normalized;
          };

          const normalizedCategory = normalizeCategory(row.category);
          
          // Validate category
          if (!EXPENSE_CATEGORIES.includes(normalizedCategory)) {
            throw new Error(`Invalid category: ${row.category}. Must be one of: ${EXPENSE_CATEGORIES.join(', ')}`);
          }

          // Determine period type
          const periodType = (row.period_type?.toLowerCase() === 'yearly' ? 'yearly' : 'monthly') as "monthly" | "yearly";
          const dates = periodType === defaultPeriodType ? defaultDates : getDefaultDates(periodType);

          // Parse dates
          let periodStart = row.period_start || dates.start;
          let periodEnd = row.period_end || dates.end;

          // Validate dates
          const startDate = new Date(periodStart);
          const endDate = new Date(periodEnd);
          if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
            throw new Error(`Invalid date format`);
          }
          if (endDate <= startDate) {
            throw new Error(`End date must be after start date`);
          }

          // Parse alert threshold
          const alertThreshold = row.alert_threshold 
            ? parseFloat(row.alert_threshold) 
            : parseFloat(defaultAlertThreshold);
          
          if (isNaN(alertThreshold) || alertThreshold < 0 || alertThreshold > 100) {
            throw new Error(`Invalid alert threshold: must be between 0 and 100`);
          }

          await addBudget({
            category: normalizedCategory,
            amount: parseFloat(row.amount),
            period_type: periodType,
            period_start: periodStart,
            period_end: periodEnd,
            alert_threshold: alertThreshold,
            project_id: selectedProjectId || null,
          });
          successCount++;
        } catch (error: any) {
          failedCount++;
          errors.push(`${row.category}: ${error.message || 'Failed to import'}`);
          console.error(`Failed to import budget for ${row.category}:`, error);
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
        queryClient.refetchQueries({ queryKey: ["budgets"] }),
        queryClient.refetchQueries({ queryKey: ["budgetStatuses"] }),
      ]);

      toast({
        title: "Import complete",
        description: `Successfully imported ${successCount} budget${successCount !== 1 ? 's' : ''}. ${failedCount > 0 ? `${failedCount} failed.` : ''}`,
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
    const defaultDates = getDefaultDates(defaultPeriodType);
    const template = `Category,Amount (UGX),Period Type,Period Start,Period End,Alert Threshold (%)
Groceries,500000,monthly,${defaultDates.start},${defaultDates.end},80
Transport,300000,monthly,${defaultDates.start},${defaultDates.end},80
Utilities,200000,monthly,${defaultDates.start},${defaultDates.end},80
Education,1000000,monthly,${defaultDates.start},${defaultDates.end},80
Family Support,400000,monthly,${defaultDates.start},${defaultDates.end},80
`;
    
    const blob = new Blob([template], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'budget_template.csv';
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
              <h3 className="text-base sm:text-lg font-semibold text-foreground">Bulk Import Budgets</h3>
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
            <Label htmlFor="default-period-type" className="text-sm font-medium text-foreground mb-2 block">
              Default Period Type (for rows without period type)
            </Label>
            <Select value={defaultPeriodType} onValueChange={(v) => setDefaultPeriodType(v as "monthly" | "yearly")}>
              <SelectTrigger className="h-10">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="monthly">Monthly</SelectItem>
                <SelectItem value="yearly">Yearly</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="default-threshold" className="text-sm font-medium text-foreground mb-2 block">
              Default Alert Threshold (%) (for rows without threshold)
            </Label>
            <Input
              id="default-threshold"
              type="number"
              min="0"
              max="100"
              value={defaultAlertThreshold}
              onChange={(e) => setDefaultAlertThreshold(e.target.value)}
              className="h-10"
            />
          </div>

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
              CSV format: Category, Amount (UGX), Period Type (optional), Period Start (optional), Period End (optional), Alert Threshold (optional)
            </p>
          </div>

          {isProcessing && (
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Processing budgets...</span>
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
              <li>First row should be headers: Category, Amount (UGX), Period Type, Period Start, Period End, Alert Threshold (%)</li>
              <li><strong>Required:</strong> Category, Amount</li>
              <li><strong>Optional:</strong> Period Type (monthly/yearly), Period Start, Period End, Alert Threshold</li>
              <li>If Period Type is omitted, the default period type above will be used</li>
              <li>If dates are omitted, default dates for the period type will be used</li>
              <li>If Alert Threshold is omitted, the default threshold above will be used</li>
              <li>Category must match one of the available expense categories</li>
              {selectedProjectId && (
                <li>Budgets will be added to the selected project</li>
              )}
            </ul>
            <p className="mt-2"><strong>Available Categories:</strong></p>
            <p className="text-xs">{EXPENSE_CATEGORIES.join(', ')}</p>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}


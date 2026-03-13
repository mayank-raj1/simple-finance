"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/lib/hooks/use-toast";
import { SUPPORTED_CURRENCIES, DATE_FORMATS } from "@/lib/types/user";
import { exportAllData, downloadAsJSON, exportTransactionsAsCSV, downloadAsCSV } from "@/lib/services/exportService";
import { getTransactions } from "@/lib/services/transactionService";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { deleteCurrentAccount } from "@/lib/firebase/auth";
import { AlertTriangle, Download, FileJson, FileSpreadsheet, Trash2 } from "lucide-react";

export default function SettingsPage() {
  const { user, userProfile, logOut } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const [exportingJSON, setExportingJSON] = useState(false);
  const [exportingCSV, setExportingCSV] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);

  const deletePhrase = "DELETE";
  const canDeleteAccount = deleteConfirmation.trim() === deletePhrase;

  const handleExportJSON = async () => {
    if (!user) return;

    setExportingJSON(true);
    try {
      const data = await exportAllData(user.uid);
      const filename = `simple-finance-backup-${new Date().toISOString().split("T")[0]}.json`;
      downloadAsJSON(data, filename);

      toast({
        title: "Export Successful",
        description: "Your data has been exported as JSON.",
      });
    } catch (error) {
      console.error("Export error:", error);
      toast({
        title: "Export Failed",
        description: "Failed to export data. Please try again.",
        variant: "destructive",
      });
    } finally {
      setExportingJSON(false);
    }
  };

  const handleExportCSV = async () => {
    if (!user) return;

    setExportingCSV(true);
    try {
      const transactions = await getTransactions(user.uid, {}, 10000);
      const csv = exportTransactionsAsCSV(transactions);
      const filename = `simple-finance-transactions-${new Date().toISOString().split("T")[0]}.csv`;
      downloadAsCSV(csv, filename);

      toast({
        title: "Export Successful",
        description: `Exported ${transactions.length} transactions as CSV.`,
      });
    } catch (error) {
      console.error("Export error:", error);
      toast({
        title: "Export Failed",
        description: "Failed to export transactions. Please try again.",
        variant: "destructive",
      });
    } finally {
      setExportingCSV(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!user || !canDeleteAccount) return;

    setDeletingAccount(true);
    try {
      await deleteCurrentAccount();
      toast({
        title: "Account deleted",
        description: "Your account and data have been permanently deleted.",
      });
      setDeleteDialogOpen(false);
      router.push("/login");
    } catch (error) {
      console.error("Delete account error:", error);
      const errorCode =
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        typeof (error as { code: unknown }).code === "string"
          ? ((error as { code: string }).code)
          : "";

      let description = "Failed to delete your account. Please try again.";
      if (
        errorCode === "auth/popup-closed-by-user" ||
        errorCode === "auth/cancelled-popup-request"
      ) {
        description = "Google re-authentication was cancelled. Account deletion was not started.";
      } else if (errorCode === "auth/popup-blocked") {
        description = "Popup was blocked. Please allow popups and try again.";
      } else if (errorCode === "auth/requires-recent-login") {
        description = "Please sign in again and retry account deletion.";
      }

      toast({
        title: "Delete failed",
        description,
        variant: "destructive",
      });
    } finally {
      setDeletingAccount(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground">
          Manage your account preferences
        </p>
      </div>

      {/* Profile */}
      <Card>
        <CardHeader>
          <CardTitle>Profile</CardTitle>
          <CardDescription>Your account information</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-1">
            <Label className="text-muted-foreground">Name</Label>
            <p className="font-medium">{userProfile?.displayName || "—"}</p>
          </div>
          <div className="grid gap-1">
            <Label className="text-muted-foreground">Email</Label>
            <p className="font-medium">{userProfile?.email || "—"}</p>
          </div>
        </CardContent>
      </Card>

      {/* Preferences */}
      <Card>
        <CardHeader>
          <CardTitle>Preferences</CardTitle>
          <CardDescription>Customize your experience</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2">
            <Label htmlFor="currency">Currency</Label>
            <Select defaultValue={userProfile?.currency || "USD"}>
              <SelectTrigger id="currency">
                <SelectValue placeholder="Select currency" />
              </SelectTrigger>
              <SelectContent>
                {SUPPORTED_CURRENCIES.map((currency) => (
                  <SelectItem key={currency.code} value={currency.code}>
                    {currency.symbol} {currency.name} ({currency.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="dateFormat">Date Format</Label>
            <Select defaultValue={userProfile?.dateFormat || "MM/dd/yyyy"}>
              <SelectTrigger id="dateFormat">
                <SelectValue placeholder="Select date format" />
              </SelectTrigger>
              <SelectContent>
                {DATE_FORMATS.map((format) => (
                  <SelectItem key={format.value} value={format.value}>
                    {format.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Button>Save Preferences</Button>
        </CardContent>
      </Card>

      {/* Export Data */}
      <Card>
        <CardHeader>
          <CardTitle>Export Your Data</CardTitle>
          <CardDescription>
            Download a backup of all your financial data
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <FileJson className="h-4 w-4 text-muted-foreground" />
                  <p className="font-medium">Export as JSON</p>
                </div>
                <p className="text-sm text-muted-foreground">
                  Complete backup including transactions, categories, tags, and rules
                </p>
              </div>
              <Button
                onClick={handleExportJSON}
                disabled={exportingJSON}
                className="w-full shrink-0 sm:w-auto"
              >
                {exportingJSON ? (
                  <>
                    <LoadingSpinner size="sm" className="mr-2" />
                    Exporting...
                  </>
                ) : (
                  <>
                    <Download className="mr-2 h-4 w-4" />
                    Export JSON
                  </>
                )}
              </Button>
            </div>

            <Separator />

            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <FileSpreadsheet className="h-4 w-4 text-muted-foreground" />
                  <p className="font-medium">Export Transactions (CSV)</p>
                </div>
                <p className="text-sm text-muted-foreground">
                  Export all transactions in CSV format for use in spreadsheets
                </p>
              </div>
              <Button
                onClick={handleExportCSV}
                disabled={exportingCSV}
                variant="outline"
                className="w-full shrink-0 sm:w-auto"
              >
                {exportingCSV ? (
                  <>
                    <LoadingSpinner size="sm" className="mr-2" />
                    Exporting...
                  </>
                ) : (
                  <>
                    <Download className="mr-2 h-4 w-4" />
                    Export CSV
                  </>
                )}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Danger Zone */}
      <Card className="border-red-900">
        <CardHeader>
          <CardTitle className="text-danger">Danger Zone</CardTitle>
          <CardDescription>Irreversible actions</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-medium">Sign Out</p>
              <p className="text-sm text-muted-foreground">
                Sign out of your account on this device
              </p>
            </div>
            <Button variant="outline" onClick={() => logOut()} className="w-full sm:w-auto">
              Sign Out
            </Button>
          </div>

          <Separator />

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-medium text-danger">Delete Account</p>
              <p className="text-sm text-muted-foreground">
                Permanently delete your account and all data
              </p>
            </div>
            <Button
              variant="destructive"
              onClick={() => {
                setDeleteConfirmation("");
                setDeleteDialogOpen(true);
              }}
              className="w-full sm:w-auto"
            >
              Delete Account
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog
        open={deleteDialogOpen}
        onOpenChange={(open) => {
          if (deletingAccount) return;
          setDeleteDialogOpen(open);
        }}
      >
        <DialogContent className="border-red-900/50 sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-danger">
              <AlertTriangle className="h-5 w-5" />
              Delete Account Permanently
            </DialogTitle>
            <DialogDescription>
              This will permanently delete your account and all stored data (transactions,
              categories, tags, rules, chats, and imports). This cannot be undone.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="rounded-lg border border-red-900/40 bg-red-950/20 p-3 text-sm">
              <p className="font-medium text-red-500">Before continuing</p>
              <p className="mt-1 text-muted-foreground">
                A Google re-authentication popup will open for security before deletion starts.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="delete-confirmation">
                Type <span className="font-mono font-semibold">{deletePhrase}</span> to confirm
              </Label>
              <Input
                id="delete-confirmation"
                value={deleteConfirmation}
                onChange={(event) => setDeleteConfirmation(event.target.value)}
                placeholder={deletePhrase}
                autoComplete="off"
                disabled={deletingAccount}
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteDialogOpen(false)}
              disabled={deletingAccount}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleDeleteAccount}
              disabled={!canDeleteAccount || deletingAccount}
            >
              {deletingAccount ? (
                <>
                  <LoadingSpinner size="sm" className="mr-2" />
                  Deleting...
                </>
              ) : (
                <>
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete Account
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

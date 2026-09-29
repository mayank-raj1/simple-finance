"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { usePushNotifications } from "@/components/notifications/PushNotificationProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "@/lib/hooks/use-toast";
import { useImportSources } from "@/lib/hooks/useImportSources";
import {
  generateIncomingMessageTokenRequest,
  getIncomingMessageSettingsRequest,
  revokeIncomingMessageTokenRequest,
  saveIncomingMessageSettingsRequest,
} from "@/lib/services/incomingMessageClientService";
import { IncomingMessageSettingsResponse } from "@/lib/types/incomingMessage";
import { SUPPORTED_CURRENCIES, DATE_FORMATS } from "@/lib/types/user";
import { exportAllData, downloadAsJSON, exportTransactionsAsCSV, downloadAsCSV } from "@/lib/services/exportService";
import { getTransactions } from "@/lib/services/transactionService";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { deleteCurrentAccount } from "@/lib/firebase/auth";
import {
  AlertTriangle,
  Bell,
  BellOff,
  Download,
  FileJson,
  FileSpreadsheet,
  KeyRound,
  Trash2,
} from "lucide-react";
import type { NotificationPermissionState } from "@/lib/types/notifications";
import Link from "next/link";
import { DEMO_DISABLED_MESSAGE, isDemoMode } from "@/lib/demo/config";

function getNotificationStatusCopy(state: NotificationPermissionState): {
  label: string;
  description: string;
} {
  switch (state) {
    case "unsupported":
      return {
        label: "Unsupported",
        description: "This browser does not support web push notifications.",
      };
    case "denied":
      return {
        label: "Blocked",
        description: "Notifications are blocked in your browser or OS settings.",
      };
    case "subscribed":
      return {
        label: "Enabled",
        description: "This device is active for push notifications.",
      };
    case "unsubscribed":
      return {
        label: "Allowed, not subscribed",
        description: "Permission is granted, but this device is not currently subscribed.",
      };
    case "granted":
      return {
        label: "Allowed",
        description: "Notification permission is granted for this browser.",
      };
    case "default":
      return {
        label: "Not enabled",
        description: "Use the button below when you are ready to allow notifications.",
      };
    default: {
      const exhaustive: never = state;
      return exhaustive;
    }
  }
}

export default function SettingsPage() {
  const { user, userProfile, logOut } = useAuth();
  const pushNotifications = usePushNotifications();
  const router = useRouter();
  const { sources } = useImportSources();
  const [exportingJSON, setExportingJSON] = useState(false);
  const [exportingCSV, setExportingCSV] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [incomingSettings, setIncomingSettings] = useState<IncomingMessageSettingsResponse | null>(
    null
  );
  const [incomingSettingsLoading, setIncomingSettingsLoading] = useState(true);
  const [incomingSourceId, setIncomingSourceId] = useState<string>("none");
  const [autoImportReady, setAutoImportReady] = useState(false);
  const [savingIncomingSettings, setSavingIncomingSettings] = useState(false);
  const [generatingIncomingToken, setGeneratingIncomingToken] = useState(false);
  const [revokingIncomingToken, setRevokingIncomingToken] = useState(false);
  const [generatedIncomingToken, setGeneratedIncomingToken] = useState<string | null>(null);
  const [incomingEndpointUrl, setIncomingEndpointUrl] = useState("/api/incoming/message");

  const deletePhrase = "DELETE";
  const canDeleteAccount = deleteConfirmation.trim() === deletePhrase;
  const notificationStatus = isDemoMode
    ? {
        label: "Off in the demo",
        description:
          "Push reminders need a real account. In the live app you get budget, import and approval alerts.",
      }
    : getNotificationStatusCopy(pushNotifications.state);

  useEffect(() => {
    if (!user) {
      return;
    }

    let cancelled = false;
    setIncomingSettingsLoading(true);

    void getIncomingMessageSettingsRequest()
      .then((settings) => {
        if (cancelled) {
          return;
        }

        setIncomingSettings(settings);
        setIncomingSourceId(settings.defaultImportSourceId || "none");
        setAutoImportReady(settings.autoImportReady);
      })
      .catch((error) => {
        if (cancelled) {
          return;
        }

        toast({
          title: "Incoming settings failed",
          description:
            error instanceof Error ? error.message : "Failed to load incoming message settings.",
          variant: "destructive",
        });
      })
      .finally(() => {
        if (!cancelled) {
          setIncomingSettingsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    setIncomingEndpointUrl(`${window.location.origin}/api/incoming/message`);
  }, []);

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

  const handleSaveIncomingSettings = async () => {
    setSavingIncomingSettings(true);
    try {
      const settings = await saveIncomingMessageSettingsRequest({
        defaultImportSourceId: incomingSourceId === "none" ? null : incomingSourceId,
        autoImportReady,
      });
      setIncomingSettings(settings);
      setAutoImportReady(settings.autoImportReady);
      setGeneratedIncomingToken(null);
      toast({
        title: "Incoming settings saved",
        description: "Incoming import preferences updated.",
      });
    } catch (error) {
      toast({
        title: "Save failed",
        description:
          error instanceof Error ? error.message : "Failed to save incoming message settings.",
        variant: "destructive",
      });
    } finally {
      setSavingIncomingSettings(false);
    }
  };

  const handleGenerateIncomingToken = async () => {
    setGeneratingIncomingToken(true);
    try {
      const result = await generateIncomingMessageTokenRequest();
      setIncomingSettings(result.settings);
      setGeneratedIncomingToken(result.token);
      toast({
        title: "Token generated",
        description: "Copy it now. The raw token is only shown this once.",
      });
    } catch (error) {
      toast({
        title: "Token generation failed",
        description: error instanceof Error ? error.message : "Failed to generate token.",
        variant: "destructive",
      });
    } finally {
      setGeneratingIncomingToken(false);
    }
  };

  const handleRevokeIncomingToken = async () => {
    setRevokingIncomingToken(true);
    try {
      const settings = await revokeIncomingMessageTokenRequest();
      setIncomingSettings(settings);
      setGeneratedIncomingToken(null);
      toast({
        title: "Token revoked",
        description: "The previous incoming token is no longer valid.",
      });
    } catch (error) {
      toast({
        title: "Token revoke failed",
        description: error instanceof Error ? error.message : "Failed to revoke token.",
        variant: "destructive",
      });
    } finally {
      setRevokingIncomingToken(false);
    }
  };

  const handleCopyIncomingToken = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast({
        title: "Copied",
        description: "Incoming token copied to clipboard.",
      });
    } catch {
      toast({
        title: "Copy failed",
        description: "Clipboard access was blocked.",
        variant: "destructive",
      });
    }
  };

  const handleEnableNotifications = async () => {
    try {
      await pushNotifications.enable();
      toast({
        title: "Notifications enabled",
        description: "This device is now subscribed for push notifications.",
      });
    } catch (error) {
      toast({
        title: "Notifications failed",
        description:
          error instanceof Error ? error.message : "Failed to enable push notifications.",
        variant: "destructive",
      });
    }
  };

  const handleDisableNotifications = async () => {
    try {
      await pushNotifications.disable();
      toast({
        title: "Notifications disabled",
        description: "This device will no longer receive push notifications from the app.",
      });
    } catch (error) {
      toast({
        title: "Disable failed",
        description:
          error instanceof Error ? error.message : "Failed to disable push notifications.",
        variant: "destructive",
      });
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

      <Card>
        <CardHeader>
          <CardTitle>Notifications</CardTitle>
          <CardDescription>
            Enable reminders for budgets, imports, approvals, and important account updates.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-4 rounded-lg border border-white/10 bg-surface-inset p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex gap-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04]">
                {pushNotifications.state === "subscribed" ? (
                  <Bell className="h-4 w-4 text-emerald-300" />
                ) : (
                  <BellOff className="h-4 w-4 text-muted-foreground" />
                )}
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-primary">{notificationStatus.label}</p>
                <p className="text-sm text-muted-foreground">{notificationStatus.description}</p>
                {pushNotifications.error ? (
                  <p className="text-xs text-danger">{pushNotifications.error}</p>
                ) : null}
              </div>
            </div>

            <div className="flex w-full shrink-0 flex-col gap-2 sm:w-auto sm:flex-row">
              {pushNotifications.state === "subscribed" ? (
                <Button
                  variant="outline"
                  onClick={handleDisableNotifications}
                  disabled={pushNotifications.isLoading}
                  className="w-full sm:w-auto"
                >
                  {pushNotifications.isLoading ? "Disabling..." : "Disable"}
                </Button>
              ) : (
                <Button
                  onClick={handleEnableNotifications}
                  disabled={
                    pushNotifications.isLoading ||
                    pushNotifications.state === "unsupported" ||
                    pushNotifications.state === "denied"
                  }
                  className="w-full sm:w-auto"
                >
                  {pushNotifications.isLoading ? "Checking..." : "Enable Notifications"}
                </Button>
              )}
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Push messages can appear on lock screens, so the app sends short generic copy and opens
            the relevant screen when tapped.
          </p>
        </CardContent>
      </Card>

      <Card data-tour="settings-incoming">
        <CardHeader>
          <CardTitle>Incoming Message Import</CardTitle>
          <CardDescription>
            Configure the default destination card/account and generate a token for posting
            transaction text to this app.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2">
            <Label htmlFor="incoming-source">Default Destination Account</Label>
            <Select
              value={incomingSourceId}
              onValueChange={setIncomingSourceId}
              disabled={incomingSettingsLoading || savingIncomingSettings}
            >
              <SelectTrigger id="incoming-source">
                <SelectValue placeholder="Select card or account" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No default destination</SelectItem>
                {sources.map((source) => (
                  <SelectItem key={source.id} value={source.id}>
                    {source.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              This is the card or account that posted text transactions will go to by default when
              they arrive at the endpoint.
            </p>
          </div>

          <div className="flex flex-col gap-3 rounded-lg border border-white/10 bg-surface-inset p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <Label htmlFor="auto-import-ready" className="text-sm font-medium">
                Auto import ready transactions
              </Label>
              <p className="text-xs text-muted-foreground">
                Automatically imports only incoming transactions with no review issues after the
                queue is processed.
              </p>
            </div>
            <Switch
              id="auto-import-ready"
              checked={autoImportReady}
              onCheckedChange={setAutoImportReady}
              disabled={incomingSettingsLoading || savingIncomingSettings}
              aria-label="Auto import ready transactions"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              onClick={handleSaveIncomingSettings}
              disabled={incomingSettingsLoading || savingIncomingSettings}
            >
              {savingIncomingSettings ? "Saving..." : "Save Incoming Settings"}
            </Button>
            <Button
              variant="outline"
              onClick={handleGenerateIncomingToken}
              disabled={isDemoMode || incomingSourceId === "none" || generatingIncomingToken}
              title={isDemoMode ? DEMO_DISABLED_MESSAGE : undefined}
            >
              <KeyRound className="mr-2 h-4 w-4" />
              {incomingSettings?.hasActiveToken ? "Rotate Token" : "Generate Token"}
            </Button>
            <Button
              variant="outline"
              onClick={handleRevokeIncomingToken}
              disabled={isDemoMode || !incomingSettings?.hasActiveToken || revokingIncomingToken}
              title={isDemoMode ? DEMO_DISABLED_MESSAGE : undefined}
            >
              Revoke Token
            </Button>
          </div>

          {isDemoMode && (
            <div className="rounded-lg border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-100">
              Posting tokens are disabled in the demo. Sample bank alerts are already waiting in{" "}
              <Link className="underline underline-offset-2" href="/transactions/incoming">
                Incoming review
              </Link>
              .
            </div>
          )}

          <div className="rounded-lg border border-white/10 bg-surface-inset p-4 text-sm">
            <p className="font-medium text-primary">Endpoint</p>
            <code className="mt-2 block rounded bg-black/20 px-3 py-2 text-xs text-secondary">
              POST {incomingEndpointUrl}
            </code>
            <p className="mt-3 text-xs text-muted-foreground">
              Send JSON with `token` and `message`. The selected default destination account is
              snapped onto each queued message when it arrives.
            </p>
          </div>

          {generatedIncomingToken && (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4">
              <p className="text-sm font-medium text-emerald-200">New token</p>
              <code className="mt-2 block break-all rounded bg-black/20 px-3 py-2 text-xs text-emerald-100">
                {generatedIncomingToken}
              </code>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void handleCopyIncomingToken(generatedIncomingToken)}
                >
                  Copy Token
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    void handleCopyIncomingToken(
                      JSON.stringify(
                        {
                          token: generatedIncomingToken,
                          message: "Yesterday coffee at Blue Bottle $6.80 debit",
                        },
                        null,
                        2
                      )
                    )
                  }
                >
                  Copy Sample Payload
                </Button>
              </div>
            </div>
          )}

          {!generatedIncomingToken && incomingSettings?.hasActiveToken && (
            <div className="rounded-lg border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-100">
              A token is already active. Generate a new one to rotate it, or revoke it to disable
              incoming posting.
            </div>
          )}
        </CardContent>
      </Card>

      {/* Export Data */}
      <Card data-tour="settings-export">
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
              <p className="font-medium">{isDemoMode ? "Exit Demo" : "Sign Out"}</p>
              <p className="text-sm text-muted-foreground">
                {isDemoMode
                  ? "Leave the demo and discard everything you changed"
                  : "Sign out of your account on this device"}
              </p>
            </div>
            <Button variant="outline" onClick={() => logOut()} className="w-full sm:w-auto">
              {isDemoMode ? "Exit Demo" : "Sign Out"}
            </Button>
          </div>

          <Separator />

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-medium text-danger">Delete Account</p>
              <p className="text-sm text-muted-foreground">
                {isDemoMode
                  ? "Disabled in the demo. Use Reset demo in the demo bar to start fresh."
                  : "Permanently delete your account and all data"}
              </p>
            </div>
            <Button
              variant="destructive"
              disabled={isDemoMode}
              title={isDemoMode ? DEMO_DISABLED_MESSAGE : undefined}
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

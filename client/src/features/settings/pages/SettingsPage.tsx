import { useState } from "react";
import { Key, Palette, User, Webhook } from "lucide-react";

import { PageHeader } from "@/components/common/PageHeader";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { env } from "@/config/env";
import { ProfileSection } from "../components/ProfileSection";
import { ApiKeysSection } from "../components/ApiKeysSection";
import { PreferencesSection } from "../components/PreferencesSection";
import { WebhooksSection } from "../components/WebhooksSection";

type SettingsTab = "profile" | "preferences" | "api-keys" | "webhooks";

export function SettingsPage() {
  useDocumentTitle("Settings");
  const [tab, setTab] = useState<SettingsTab>("profile");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Manage your account, preferences, and API access."
      />

      <Tabs
        value={tab}
        onValueChange={(value) => setTab(value as SettingsTab)}
        className="space-y-6"
      >
        <TabsList variant="underline">
          <TabsTrigger variant="underline" value="profile">
            <User />
            Profile
          </TabsTrigger>
          <TabsTrigger variant="underline" value="preferences">
            <Palette />
            Preferences
          </TabsTrigger>
          {env.features.apiKeys && (
            <TabsTrigger variant="underline" value="api-keys">
              <Key />
              API Keys
            </TabsTrigger>
          )}
          <TabsTrigger variant="underline" value="webhooks">
            <Webhook />
            Webhooks &amp; CI/CD
          </TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="space-y-6">
          <ProfileSection />
        </TabsContent>

        <TabsContent value="preferences" className="space-y-6">
          <PreferencesSection />
        </TabsContent>

        {env.features.apiKeys && (
          <TabsContent value="api-keys" className="space-y-6">
            <ApiKeysSection />
          </TabsContent>
        )}

        <TabsContent value="webhooks" className="space-y-6">
          <WebhooksSection />
        </TabsContent>
      </Tabs>
    </div>
  );
}
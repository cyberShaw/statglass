// The Websites row's actions: add one, open one, or stop watching one.
import { Action, ActionPanel, Form, Icon, Keyboard, Toast, showToast, useNavigation } from "@raycast/api";
import { useState } from "react";
import { websiteName, websiteUrl } from "../core/websites";
import type { Websites } from "./use-websites";

function AddWebsite({ onAdd }: { onAdd: (url: string) => Promise<void> }) {
  const { pop } = useNavigation();
  const [error, setError] = useState<string>();
  return (
    <Form
      navigationTitle="Add Website"
      actions={
        <ActionPanel>
          <Action.SubmitForm
            title="Add Website"
            icon={Icon.Plus}
            onSubmit={async ({ address }: { address: string }) => {
              const url = websiteUrl(address);
              if (!url) return setError("A web address, such as example.com or https://example.com/health");
              await onAdd(url);
              await showToast({ style: Toast.Style.Success, title: `Watching ${websiteName(url)}` });
              pop();
            }}
          />
        </ActionPanel>
      }
    >
      <Form.TextField
        id="address"
        title="Address"
        placeholder="example.com"
        error={error}
        onChange={() => setError(undefined)}
        info="Checked from this Mac once a minute: whether it answers, how fast, and when its certificate expires. Only the site itself sees the request."
      />
    </Form>
  );
}

export function AddWebsiteAction({ websites }: { websites: Websites }) {
  return (
    <Action.Push
      title="Add Website…"
      icon={Icon.Plus}
      shortcut={Keyboard.Shortcut.Common.New}
      target={<AddWebsite onAdd={websites.add} />}
    />
  );
}

/** Low in the menu, because Tinycast shows only its first five rows. */
export function WebsiteActions({ websites }: { websites: Websites }) {
  if (!websites.list.length) return null;
  return (
    <ActionPanel.Section title="Websites">
      <ActionPanel.Submenu title="Open Website" icon={Icon.Globe}>
        {websites.list.map((url) => (
          <Action.OpenInBrowser key={url} title={websiteName(url)} url={url} />
        ))}
      </ActionPanel.Submenu>
      <ActionPanel.Submenu title="Stop Watching" icon={Icon.XMarkCircle}>
        {websites.list.map((url) => (
          <Action key={url} title={websiteName(url)} onAction={() => websites.remove(url)} />
        ))}
      </ActionPanel.Submenu>
    </ActionPanel.Section>
  );
}

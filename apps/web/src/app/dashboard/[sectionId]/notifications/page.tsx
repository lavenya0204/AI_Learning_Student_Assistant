"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";

type Settings = {
  studyReminderEnabled: boolean;
  sessionStartTime: string;
  sessionEndTime: string;
  pendingAlertEnabled: boolean;
  pendingAlertTime: string;
  weakTopicWarningEnabled: boolean;
};

export default function NotificationSettingsPage() {
  const routeParams = useParams<{ sectionId: string }>();
  const sectionId = Array.isArray(routeParams.sectionId)
    ? routeParams.sectionId[0]
    : (routeParams.sectionId ?? "");

  const [settings, setSettings] = useState<Settings>({
    studyReminderEnabled: true,
    sessionStartTime: "07:30",
    sessionEndTime: "09:30",
    pendingAlertEnabled: true,
    pendingAlertTime: "20:00",
    weakTopicWarningEnabled: true,
  });
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (!sectionId) return;
    fetch(`/api/sections/${sectionId}/notifications/settings`)
      .then((r) => r.json())
      .then((data) => {
        if (data.setting) {
          setSettings({
            studyReminderEnabled: data.setting.studyReminderEnabled,
            sessionStartTime: data.setting.sessionStartTime,
            sessionEndTime: data.setting.sessionEndTime,
            pendingAlertEnabled: data.setting.pendingAlertEnabled,
            pendingAlertTime: data.setting.pendingAlertTime,
            weakTopicWarningEnabled: data.setting.weakTopicWarningEnabled,
          });
        }
      });
  }, [sectionId]);

  async function save() {
    const res = await fetch(`/api/sections/${sectionId}/notifications/settings`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || "Unable to save settings");
      return;
    }
    setMsg("Reminder settings saved.");
  }

  return (
    <div className="card" style={{ padding: "1rem" }}>
      <h2 style={{ marginTop: 0 }}>Notification / Reminder Settings</h2>
      <p className="helper">
        Study reminder (15 min before), daily 8PM pending alerts, and weak-topic warnings.
      </p>

      <div className="grid" style={{ marginTop: "0.7rem" }}>
        <label className="sectionItem" style={{ cursor: "pointer" }}>
          <input
            type="checkbox"
            checked={settings.studyReminderEnabled}
            onChange={(e) =>
              setSettings((s) => ({ ...s, studyReminderEnabled: e.target.checked }))
            }
            style={{ marginRight: "0.5rem" }}
          />
          Study time reminder
        </label>

        <div className="grid twoCol">
          <div>
            <label className="label">Session Start Time</label>
            <input
              className="input"
              type="time"
              value={settings.sessionStartTime}
              onChange={(e) =>
                setSettings((s) => ({ ...s, sessionStartTime: e.target.value }))
              }
            />
          </div>
          <div>
            <label className="label">Session End Time</label>
            <input
              className="input"
              type="time"
              value={settings.sessionEndTime}
              onChange={(e) =>
                setSettings((s) => ({ ...s, sessionEndTime: e.target.value }))
              }
            />
          </div>
        </div>

        <label className="sectionItem" style={{ cursor: "pointer" }}>
          <input
            type="checkbox"
            checked={settings.pendingAlertEnabled}
            onChange={(e) =>
              setSettings((s) => ({ ...s, pendingAlertEnabled: e.target.checked }))
            }
            style={{ marginRight: "0.5rem" }}
          />
          Today's pending tasks alert
        </label>

        <div>
          <label className="label">Pending Alert Time</label>
          <input
            className="input"
            type="time"
            value={settings.pendingAlertTime}
            onChange={(e) =>
              setSettings((s) => ({ ...s, pendingAlertTime: e.target.value }))
            }
          />
        </div>

        <label className="sectionItem" style={{ cursor: "pointer" }}>
          <input
            type="checkbox"
            checked={settings.weakTopicWarningEnabled}
            onChange={(e) =>
              setSettings((s) => ({ ...s, weakTopicWarningEnabled: e.target.checked }))
            }
            style={{ marginRight: "0.5rem" }}
          />
          Weak topic warning
        </label>

        <button className="btn btnPrimary" onClick={save}>
          Save Settings
        </button>
        {msg ? <div className="msg ok">{msg}</div> : null}
      </div>
    </div>
  );
}


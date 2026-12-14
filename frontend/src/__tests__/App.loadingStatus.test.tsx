// Verify that App only shows the wake-up hint while backend readiness is unknown.
// Affects: frontend/src/App.tsx and frontend/src/services/adaptApi.ts.

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { adaptText } from "../services/adaptApi";
import type { AdaptationResponse } from "../types/trisco";

// Keep InputForm's validation helpers real so only the request is controlled.
vi.mock("../services/adaptApi", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../services/adaptApi")>();
  return { ...actual, adaptText: vi.fn() };
});

// --- Fixtures and helpers ---

const ADAPTING_STATUS = "Skapar elevbladet...";
const COLD_START_STATUS =
  "Tjänsten startar upp – det första elevbladet kan ta upp till 45 sekunder...";
const WORKSHEET: AdaptationResponse = {
  adapted_title: "Vattnets kretslopp",
  adapted_text: "Vatten rör sig.",
  chunks: [],
  glossary: [],
  questions: [],
};

// The tests choose when a response arrives relative to the six-second hint.
/**
 * Create a pending request that can be settled from the test.
 * @template T The response type.
 * @returns The request promise and its resolve and reject callbacks.
 */
function pendingRequest<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}
/********************************************************************************/

// Use the real form to make sure the status changes on the teacher's submit.
/**
 * Submit the current source text without waiting for the mocked request.
 * @returns Nothing; the loading status can be asserted immediately.
 */
function submitWorksheet(): void {
  fireEvent.click(screen.getByRole("button", { name: "Anpassa" }));
}
/********************************************************************************/

// --- Loading states ---

describe("App loading status", () => {
  const healthFetch = vi.fn<typeof fetch>();
  const originalScrollIntoView = HTMLElement.prototype.scrollIntoView;

  beforeEach(() => {
    vi.useFakeTimers();
    healthFetch.mockReset();
    vi.stubGlobal("fetch", healthFetch);
    vi.mocked(adaptText).mockReset();
    vi.mocked(adaptText).mockReturnValue(new Promise(() => {}));
    HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    cleanup();
    HTMLElement.prototype.scrollIntoView = originalScrollIntoView;
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("keeps the normal message on a slow first submission after a successful health check", async () => {
    healthFetch.mockResolvedValue(new Response(null, { status: 200 }));
    await act(async () => {
      render(<App />);
    });
    expect(healthFetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/health$/),
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Testa med exempeltext" }));

    submitWorksheet();
    expect(screen.getByRole("status")).toHaveTextContent(ADAPTING_STATUS);

    act(() => vi.advanceTimersByTime(6000));
    expect(screen.getByRole("status")).toHaveTextContent(ADAPTING_STATUS);
  });

  it("shows the delayed hint without an OK health response but stays warm after adaptation succeeds", async () => {
    healthFetch.mockResolvedValue(new Response(null, { status: 503 }));
    const firstAdaptation = pendingRequest<AdaptationResponse>();
    vi.mocked(adaptText).mockReturnValueOnce(firstAdaptation.promise);
    await act(async () => {
      render(<App />);
    });
    fireEvent.click(screen.getByRole("button", { name: "Testa med exempeltext" }));

    submitWorksheet();
    act(() => vi.advanceTimersByTime(5999));
    expect(screen.getByRole("status")).toHaveTextContent(ADAPTING_STATUS);

    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByRole("status")).toHaveTextContent(COLD_START_STATUS);

    await act(async () => firstAdaptation.resolve(WORKSHEET));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();

    submitWorksheet();
    expect(screen.getByRole("status")).toHaveTextContent(ADAPTING_STATUS);
    act(() => vi.advanceTimersByTime(6000));
    expect(screen.getByRole("status")).toHaveTextContent(ADAPTING_STATUS);
  });

  it("returns to the normal message if health confirms readiness during a slow request", async () => {
    const health = pendingRequest<Response>();
    healthFetch.mockReturnValue(health.promise);
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Testa med exempeltext" }));
    submitWorksheet();

    act(() => vi.advanceTimersByTime(6000));
    expect(screen.getByRole("status")).toHaveTextContent(COLD_START_STATUS);

    await act(async () => health.resolve(new Response(null, { status: 200 })));
    expect(screen.getByRole("status")).toHaveTextContent(ADAPTING_STATUS);
  });

  it("resets the hint on failure so a cold retry starts with the normal message", async () => {
    healthFetch.mockRejectedValue(new TypeError("Health check unavailable"));
    const firstAdaptation = pendingRequest<AdaptationResponse>();
    vi.mocked(adaptText).mockReturnValueOnce(firstAdaptation.promise);
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Testa med exempeltext" }));
    submitWorksheet();

    act(() => vi.advanceTimersByTime(6000));
    expect(screen.getByRole("status")).toHaveTextContent(COLD_START_STATUS);

    await act(async () => firstAdaptation.reject(new Error("Det gick inte att skapa elevbladet.")));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Det gick inte att skapa elevbladet.");

    submitWorksheet();
    expect(screen.getByRole("status")).toHaveTextContent(ADAPTING_STATUS);
    act(() => vi.advanceTimersByTime(6000));
    expect(screen.getByRole("status")).toHaveTextContent(COLD_START_STATUS);
  });
});

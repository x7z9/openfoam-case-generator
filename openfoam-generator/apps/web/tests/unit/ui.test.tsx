/**
 * UI bot: drives the merged site's interactive surfaces the way a user (or a hostile
 * visitor) would — keyboard, labels, invalid input, export buttons, and the tab
 * navigation of a project page. jsdom, so no browser binary is needed in CI.
 */
// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import Generator from "@/components/course/Generator";
import Calculators from "@/components/course/Calculators";
import { ProjectsList } from "@/components/course/Projects";
import { CurriculumList } from "@/components/course/Curriculum";
import { projects } from "@/projects";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn(), prefetch: vi.fn(), back: vi.fn() }),
  usePathname: () => "/",
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

beforeEach(() => {
  localStorage.clear();
  push.mockClear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("case generator UI", () => {
  it("renders the four panels and the derived quantities", () => {
    render(<Generator />);
    for (const heading of [/Distribution profile/i, /Geometry/i, /Derived quantities/i, /Static checks/i]) {
      expect(screen.getAllByText(heading).length).toBeGreaterThan(0);
    }
    expect(screen.getByText("Reynolds number Re = U L / ν")).toBeTruthy();
  });

  it("blocks the export when a parameter becomes impossible", () => {
    render(<Generator />);
    const exportButton = screen.getByRole("button", { name: /Download case/i }) as HTMLButtonElement;
    expect(exportButton.disabled).toBe(false);

    // viscosity of zero is unphysical: the check list must go blocking
    const nu = screen.getByLabelText(/kinematic viscosity/i) as HTMLInputElement;
    fireEvent.change(nu, { target: { value: "0" } });
    fireEvent.blur(nu);

    expect((screen.getByRole("button", { name: /Download case/i }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getAllByText(/blocking/i).length).toBeGreaterThan(0);
  });

  it("keeps garbage input out of the spec instead of rendering NaN", () => {
    render(<Generator />);
    const cells = screen.getByLabelText(/cells across/i) as HTMLInputElement;
    fireEvent.change(cells, { target: { value: "abc" } });
    fireEvent.blur(cells);
    expect(document.body.textContent).not.toMatch(/NaN|undefined/);
  });

  it("switches geometry and shows the matching patch list", () => {
    render(<Generator />);
    fireEvent.click(screen.getByRole("button", { name: /Cylinder wake/i }));
    expect(screen.getByText(/20 D × 10 D box/)).toBeTruthy();
  });

  it("exports through the API and falls back to local packing when it is down", async () => {
    const zip = new Blob([new Uint8Array([80, 75, 3, 4])], { type: "application/zip" });
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(zip, { status: 200 }));
    const createObjectURL = vi.fn(() => "blob:case");
    const revokeObjectURL = vi.fn();
    Object.assign(URL, { createObjectURL, revokeObjectURL });

    render(<Generator />);
    fireEvent.click(screen.getByRole("button", { name: /Download case/i }));

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/generate");
    expect(init?.method).toBe("POST");
    expect(init?.headers).toMatchObject({ "Content-Type": "application/json" });
    await vi.waitFor(() => expect(createObjectURL).toHaveBeenCalled());

    // server unavailable -> the browser packer produces the same archive
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    fireEvent.click(screen.getByRole("button", { name: /Download case/i }));
    await vi.waitFor(() => expect(createObjectURL.mock.calls.length).toBeGreaterThanOrEqual(2));
  });

  it("reports a rejected export instead of claiming success", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ error: "The case does not pass the blocking checks" }), {
        status: 422,
        headers: { "content-type": "application/json" },
      }),
    );
    render(<Generator />);
    fireEvent.click(screen.getByRole("button", { name: /Download case/i }));
    await vi.waitFor(() => expect(screen.getAllByText(/does not pass the blocking checks/i).length).toBeGreaterThan(0));
  });
});

describe("course pages UI", () => {
  it("lists every project and links to its page", () => {
    render(<ProjectsList />);
    const links = screen.getAllByRole("link").map((a) => a.getAttribute("href"));
    // every curated project is reachable and the slug matches the data
    expect(links.filter((href) => href?.startsWith("/projects/"))).toHaveLength(projects.length);
    expect(links).toContain(`/projects/${projects[0].id}`);
  });

  it("filters projects by level without dropping rows", () => {
    render(<ProjectsList />);
    const before = screen.getAllByRole("link").length;
    fireEvent.click(screen.getByRole("button", { name: "PhD" }));
    expect(screen.getAllByRole("link").length).toBeLessThan(before);
    fireEvent.click(screen.getByRole("button", { name: "All" }));
    expect(screen.getAllByRole("link").length).toBe(before);
  });

  it("lists the curriculum modules with their hours", () => {
    render(<CurriculumList />);
    expect(screen.getAllByRole("link").some((a) => a.getAttribute("href")?.startsWith("/curriculum/"))).toBe(true);
  });

  it("recomputes the Reynolds number when the velocity changes", () => {
    render(<Calculators />);
    const u = screen.getAllByLabelText(/Velocity U/i)[0] as HTMLInputElement;
    const before = document.body.textContent ?? "";
    fireEvent.change(u, { target: { value: "5" } });
    expect(document.body.textContent).not.toBe(before);
    expect(document.body.textContent).toMatch(/Re/);
    expect(document.body.textContent).not.toMatch(/NaN/);
  });
});

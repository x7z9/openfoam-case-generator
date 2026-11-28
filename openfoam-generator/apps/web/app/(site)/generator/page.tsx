import Generator from "@/components/course/Generator";

export const metadata = {
  title: "Case generator",
  description:
    "Describe an OpenFOAM case — distribution profile, geometry, resolution, fluid — and download a validated, checksummed project.",
};

export default function Page() {
  return <Generator />;
}

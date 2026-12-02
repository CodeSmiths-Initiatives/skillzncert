import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      // The application form posts its uploads through a server action
      // (passport + school ID up to 1MB each, placement letter up to 2MB).
      // The default 1MB limit rejected submissions whose files added up to more than 1MB.
      bodySizeLimit: "5mb",
    },
  },
};

export default nextConfig;

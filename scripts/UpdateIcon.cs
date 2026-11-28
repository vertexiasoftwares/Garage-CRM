using System;
using System.IO;
using System.Runtime.InteropServices;

class Program
{
    [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    static extern IntPtr BeginUpdateResource(string pFileName, bool bDeleteExistingResources);

    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool UpdateResource(IntPtr hUpdate, IntPtr lpType, IntPtr lpName, ushort wLanguage, byte[] lpData, uint cbData);

    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool EndUpdateResource(IntPtr hUpdate, bool fDiscard);

    static readonly IntPtr RT_ICON = (IntPtr)3;
    static readonly IntPtr RT_GROUP_ICON = (IntPtr)14;

    static int Main(string[] args)
    {
        if (args.Length < 2)
        {
            Console.WriteLine("Usage: UpdateIcon <target.exe> <icon.ico>");
            return 1;
        }

        string exePath = Path.GetFullPath(args[0]);
        string icoPath = Path.GetFullPath(args[1]);

        if (!File.Exists(exePath))
        {
            Console.WriteLine("Target EXE not found: " + exePath);
            return 1;
        }
        if (!File.Exists(icoPath))
        {
            Console.WriteLine("Icon file not found: " + icoPath);
            return 1;
        }

        byte[] icoBytes = File.ReadAllBytes(icoPath);
        if (icoBytes.Length < 6)
        {
            Console.WriteLine("Invalid ICO file: too small");
            return 1;
        }

        ushort reserved = BitConverter.ToUInt16(icoBytes, 0);
        ushort type = BitConverter.ToUInt16(icoBytes, 2);
        ushort count = BitConverter.ToUInt16(icoBytes, 4);

        if (type != 1 || count == 0)
        {
            Console.WriteLine("Invalid ICO file: type=" + type + ", count=" + count);
            return 1;
        }

        Console.WriteLine("ICO has " + count + " image(s)");

        IntPtr hUpdate = BeginUpdateResource(exePath, false);
        if (hUpdate == IntPtr.Zero)
        {
            int err = Marshal.GetLastWin32Error();
            Console.WriteLine("BeginUpdateResource failed with error " + err);
            return 1;
        }

        // Build GRPICONDIR structure
        // Header: 6 bytes
        // Each entry: 14 bytes
        int grpSize = 6 + (count * 14);
        byte[] grpBytes = new byte[grpSize];

        // Copy 6-byte header
        Array.Copy(icoBytes, 0, grpBytes, 0, 6);

        int icoDirOffset = 6;
        int grpDirOffset = 6;

        for (ushort i = 0; i < count; i++)
        {
            ushort iconId = (ushort)(i + 1);

            // Read ICO directory entry (16 bytes)
            byte width = icoBytes[icoDirOffset + 0];
            byte height = icoBytes[icoDirOffset + 1];
            byte colors = icoBytes[icoDirOffset + 2];
            byte res = icoBytes[icoDirOffset + 3];
            ushort planes = BitConverter.ToUInt16(icoBytes, icoDirOffset + 4);
            ushort bpp = BitConverter.ToUInt16(icoBytes, icoDirOffset + 6);
            uint bytesInRes = BitConverter.ToUInt32(icoBytes, icoDirOffset + 8);
            uint imageOffset = BitConverter.ToUInt32(icoBytes, icoDirOffset + 12);

            // Write GRPICONDIRENTRY (14 bytes)
            grpBytes[grpDirOffset + 0] = width;
            grpBytes[grpDirOffset + 1] = height;
            grpBytes[grpDirOffset + 2] = colors;
            grpBytes[grpDirOffset + 3] = res;
            Array.Copy(BitConverter.GetBytes(planes), 0, grpBytes, grpDirOffset + 4, 2);
            Array.Copy(BitConverter.GetBytes(bpp), 0, grpBytes, grpDirOffset + 6, 2);
            Array.Copy(BitConverter.GetBytes(bytesInRes), 0, grpBytes, grpDirOffset + 8, 4);
            Array.Copy(BitConverter.GetBytes(iconId), 0, grpBytes, grpDirOffset + 12, 2);

            // Extract image data from ICO
            byte[] imgData = new byte[bytesInRes];
            Array.Copy(icoBytes, (int)imageOffset, imgData, 0, (int)bytesInRes);

            // Update RT_ICON resource
            bool okIcon = UpdateResource(hUpdate, RT_ICON, (IntPtr)iconId, 0, imgData, bytesInRes);
            if (!okIcon)
            {
                int err = Marshal.GetLastWin32Error();
                Console.WriteLine("UpdateResource RT_ICON " + iconId + " failed with error " + err);
                EndUpdateResource(hUpdate, true);
                return 1;
            }

            icoDirOffset += 16;
            grpDirOffset += 14;
        }

        // Update RT_GROUP_ICON resource (resource ID = 1)
        bool okGroup = UpdateResource(hUpdate, RT_GROUP_ICON, (IntPtr)1, 0, grpBytes, (uint)grpSize);
        if (!okGroup)
        {
            int err = Marshal.GetLastWin32Error();
            Console.WriteLine("UpdateResource RT_GROUP_ICON failed with error " + err);
            EndUpdateResource(hUpdate, true);
            return 1;
        }

        // Also update resource ID = 32512 (standard IDI_APPLICATION if present)
        UpdateResource(hUpdate, RT_GROUP_ICON, (IntPtr)32512, 0, grpBytes, (uint)grpSize);

        bool okEnd = EndUpdateResource(hUpdate, false);
        if (!okEnd)
        {
            int err = Marshal.GetLastWin32Error();
            Console.WriteLine("EndUpdateResource failed with error " + err);
            return 1;
        }

        Console.WriteLine("Successfully updated embedded icon in: " + exePath);
        return 0;
    }
}


export default function Footer() {
  return (
    <footer className="bg-gray-50 border-t border-gray-200 py-8 text-center text-gray-500 text-sm">
      <p>&copy; {new Date().getFullYear()} ProjectFlow. Built for the CV.</p>
    </footer>
  );
}
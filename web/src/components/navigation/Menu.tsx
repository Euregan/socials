import { Plus, Rss, Settings, Volleyball, Youtube } from "lucide-react";
import { Button } from "../form/Button";
import { useMemo, useState, type ReactNode } from "react";
import { Modal } from "../container/Modal";
import { useSources } from "../../hooks/useSources";
import { NewSource } from "../../ui/NewSource";
import { Link, useLocation } from "wouter";
import { Tooltip } from "../feedback/Tooltip";
import { SourceThumbnail } from "../data/SourceThumbnail";
import type { SourceType } from "../../api";
import * as style from "./Menu.css";
import { useGroups } from "../../hooks/useGroups";
import { DynamicIcon } from "lucide-react/dynamic";
import type { Icon } from "../form/IconPicker";

const sourceIcons = {
  RSS: <Rss />,
  Youtube: <Youtube />,
} satisfies Record<SourceType, ReactNode>;

type MenuLinkProps = {
  label: string;
  to: string;
  current: boolean;
  children: ReactNode;
};

const MenuLink = ({ label, to, current, children }: MenuLinkProps) => (
  <Tooltip text={label}>
    <Link
      href={to}
      className={style.link}
      aria-label={label}
      aria-current={current ? "page" : undefined}
    >
      {children}
    </Link>
  </Tooltip>
);

type SourceProps = {
  type: SourceType;
};

const Source = ({ type }: SourceProps) => {
  const { sources } = useSources();

  const [route] = useLocation();
  const sourceRoute = `/source/${type.toLocaleLowerCase()}`;
  const isSourceRoute = route.startsWith(sourceRoute);

  const allItems = useMemo(
    () =>
      sources
        .filter((source) => source.type === type)
        .sort((a, b) => a.name.localeCompare(b.name)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sources],
  );
  const filteredItems = useMemo(
    () => allItems.slice(0, isSourceRoute ? undefined : 3),
    [allItems, isSourceRoute],
  );

  return (
    <div className={style.sourceWrapper[isSourceRoute ? "active" : "inactive"]}>
      <MenuLink
        label={type}
        to={isSourceRoute ? "/" : sourceRoute}
        current={isSourceRoute}
      >
        {sourceIcons[type]}
      </MenuLink>

      <div
        className={
          style.scrollableSources[isSourceRoute ? "active" : "inactive"]
        }
      >
        <ul className={style.sources[isSourceRoute ? "active" : "inactive"]}>
          {filteredItems.map((source) => (
            <li key={source.id} className={style.source}>
              <SourceThumbnail id={source.id} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

export const Menu = () => {
  const [newFeedModalOpen, setNewFeedModalOpen] = useState(false);

  const { groups } = useGroups();
  const [route] = useLocation();

  return (
    <>
      <nav className={style.menu}>
        <MenuLink label="All articles" to="/" current={route === "/"}>
          <Volleyball />
        </MenuLink>

        <Button label="Add a source" onClick={() => setNewFeedModalOpen(true)}>
          <Plus />
        </Button>

        {groups.map((group) => (
          <MenuLink
            key={group.id}
            label={group.name}
            to={`/group/${group.id}`}
            current={route === `/group/${group.id}`}
          >
            <DynamicIcon name={group.icon as Icon} />
          </MenuLink>
        ))}

        <Source type="RSS" />
        <Source type="Youtube" />

        <div className={style.settings}>
          <MenuLink
            label="Settings"
            to="/settings"
            current={route === "/settings"}
          >
            <Settings />
          </MenuLink>
        </div>
      </nav>

      <Modal open={newFeedModalOpen} onClose={() => setNewFeedModalOpen(false)}>
        <NewSource onAdded={() => setNewFeedModalOpen(false)} />
      </Modal>
    </>
  );
};
